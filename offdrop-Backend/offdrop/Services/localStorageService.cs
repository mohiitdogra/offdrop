using System.Buffers;
using System.Text.Json;
using Microsoft.Extensions.Options;
using offdrop.Options;
using offdrop.Services.Interfaces;

namespace offdrop.Services;

public class LocalStorageService : IStorageService
{
    private const string ManifestFileName = "manifest.json";
    private const string CompletingManifestFileName = "manifest.completing.json";
    private readonly string _rootPath;
    private readonly string _stagingPath;

    public LocalStorageService(IOptions<StorageOptions> options, IWebHostEnvironment env)
    {
        var configured = options.Value.LocalStoragePath;
        _rootPath = Path.GetFullPath(
            Path.IsPathRooted(configured)
                ? configured
                : Path.Combine(env.ContentRootPath, configured));
        _stagingPath = Path.Combine(_rootPath, "_staging");

        Directory.CreateDirectory(_rootPath);
        Directory.CreateDirectory(_stagingPath);
    }

    public async Task<string> SaveFileAsync(Guid transferId, IFormFile file, CancellationToken ct = default)
    {
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();

        // Forward-slash key format matches cloud object storage conventions
        var key = $"{transferId:N}/{Guid.NewGuid():N}{ext}";
        var fullPath = ResolveSafePath(key);

        Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);

        await using var target = new FileStream(fullPath, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, useAsync: true);
        await file.CopyToAsync(target, ct);

        return key;
    }

    public Task<Stream?> OpenReadAsync(string storedFileKey, CancellationToken ct = default)
    {
        var fullPath = ResolveSafePath(storedFileKey);
        if (!File.Exists(fullPath))
            return Task.FromResult<Stream?>(null);

        Stream stream = new FileStream(fullPath, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, useAsync: true);
        return Task.FromResult<Stream?>(stream);
    }

    public Task DeleteFilesAsync(IEnumerable<string> storedFileKeys, CancellationToken ct = default)
    {
        var directoriesToCheck = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var key in storedFileKeys)
        {
            var fullPath = ResolveSafePath(key);
            if (File.Exists(fullPath))
                File.Delete(fullPath);

            var dir = Path.GetDirectoryName(fullPath);
            if (dir is not null && !string.Equals(dir, _rootPath, StringComparison.OrdinalIgnoreCase))
                directoriesToCheck.Add(dir);
        }

        // Remove empty per-transfer subfolders after deleting their files
        foreach (var dir in directoriesToCheck)
        {
            if (Directory.Exists(dir) && !Directory.EnumerateFileSystemEntries(dir).Any())
                Directory.Delete(dir);
        }

        return Task.CompletedTask;
    }

    public async Task InitializeUploadSessionAsync(UploadSessionManifest manifest, CancellationToken ct = default)
    {
        var sessionDir = ResolveSafeStagingSessionPath(manifest.UploadId);
        Directory.CreateDirectory(sessionDir);

        var manifestPath = Path.Combine(sessionDir, ManifestFileName);
        await using var fs = new FileStream(manifestPath, FileMode.CreateNew, FileAccess.Write, FileShare.None, 4096, useAsync: true);
        await JsonSerializer.SerializeAsync(fs, manifest, cancellationToken: ct);
    }

    public async Task<UploadSessionManifest?> GetUploadSessionAsync(Guid uploadId, CancellationToken ct = default)
    {
        var sessionDir = ResolveSafeStagingSessionPath(uploadId);
        var manifestPath = Path.Combine(sessionDir, ManifestFileName);
        if (!File.Exists(manifestPath))
            return null;

        await using var fs = new FileStream(manifestPath, FileMode.Open, FileAccess.Read, FileShare.Read, 4096, useAsync: true);
        return await JsonSerializer.DeserializeAsync<UploadSessionManifest>(fs, cancellationToken: ct);
    }

    public async Task<(UploadSessionManifest? Manifest, bool AlreadyCompleting)> TryBeginUploadCompletionAsync(
        Guid uploadId, CancellationToken ct = default)
    {
        var sessionDir = ResolveSafeStagingSessionPath(uploadId);
        var manifestPath = Path.Combine(sessionDir, ManifestFileName);
        var completingPath = Path.Combine(sessionDir, CompletingManifestFileName);

        if (!File.Exists(manifestPath))
            return (null, File.Exists(completingPath));

        try
        {
            File.Move(manifestPath, completingPath, overwrite: false);
        }
        catch (IOException)
        {
            return (null, File.Exists(completingPath));
        }

        await using var fs = new FileStream(completingPath, FileMode.Open, FileAccess.Read, FileShare.Read, 4096, useAsync: true);
        var manifest = await JsonSerializer.DeserializeAsync<UploadSessionManifest>(fs, cancellationToken: ct);
        return (manifest, false);
    }

    public async Task<(long ReceivedBytes, string? Error, int StatusCode)> WriteUploadChunkAsync(
        Guid uploadId,
        int fileIndex,
        long offset,
        Stream chunkStream,
        long maxAllowedFileBytes,
        long maxChunkBytes,
        CancellationToken ct = default)
    {
        if (offset < 0 || offset > maxAllowedFileBytes)
            return (0, "Invalid upload chunk offset.", 400);

        var partPath = ResolveSafeStagedFilePath(uploadId, fileIndex);
        FileStream fs;
        try
        {
            fs = new FileStream(partPath, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None, 81920, useAsync: true);
        }
        catch (IOException)
        {
            return (0, "Another chunk upload for this file is currently in progress.", 409);
        }

        await using (fs)
        {
            if (offset > fs.Length)
                return (0, "Upload chunk offset skips missing file bytes.", 400);

            fs.Seek(offset, SeekOrigin.Begin);

            var buffer = ArrayPool<byte>.Shared.Rent(81920);
            long bytesWritten = 0;
            try
            {
                int read;
                while ((read = await chunkStream.ReadAsync(buffer.AsMemory(0, buffer.Length), ct)) > 0)
                {
                    if (bytesWritten + read > maxChunkBytes)
                        return (0, "Upload chunk exceeds the maximum chunk size.", 413);

                    if (offset + bytesWritten + read > maxAllowedFileBytes)
                        return (0, "Uploaded data exceeds the declared file size.", 400);

                    await fs.WriteAsync(buffer.AsMemory(0, read), ct);
                    bytesWritten += read;
                }
            }
            finally
            {
                ArrayPool<byte>.Shared.Return(buffer);
            }

            if (bytesWritten == 0)
                return (0, "Upload chunk cannot be empty.", 400);

            await fs.FlushAsync(ct);
            return (fs.Length, null, 200);
        }
    }

    public Task<long?> GetStagedFileLengthAsync(Guid uploadId, int fileIndex, CancellationToken ct = default)
    {
        var partPath = ResolveSafeStagedFilePath(uploadId, fileIndex);
        if (!File.Exists(partPath))
            return Task.FromResult<long?>(null);

        return Task.FromResult<long?>(new FileInfo(partPath).Length);
    }

    public Task<Stream?> OpenStagedFileReadAsync(Guid uploadId, int fileIndex, CancellationToken ct = default)
    {
        var partPath = ResolveSafeStagedFilePath(uploadId, fileIndex);
        if (!File.Exists(partPath))
            return Task.FromResult<Stream?>(null);

        Stream stream = new FileStream(partPath, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, useAsync: true);
        return Task.FromResult<Stream?>(stream);
    }

    public Task<string> CommitStagedFileAsync(
        Guid uploadId, int fileIndex, Guid transferId, string originalFileName, CancellationToken ct = default)
    {
        var partPath = ResolveSafeStagedFilePath(uploadId, fileIndex);
        if (!File.Exists(partPath))
            throw new FileNotFoundException("Staged upload file not found.", partPath);

        var ext = Path.GetExtension(originalFileName).ToLowerInvariant();
        var key = $"{transferId:N}/{Guid.NewGuid():N}{ext}";
        var fullPath = ResolveSafePath(key);

        Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);
        File.Move(partPath, fullPath, overwrite: false);

        return Task.FromResult(key);
    }

    public Task DeleteUploadSessionAsync(Guid uploadId, CancellationToken ct = default)
    {
        var sessionDir = ResolveSafeStagingSessionPath(uploadId);
        if (Directory.Exists(sessionDir))
            Directory.Delete(sessionDir, recursive: true);

        return Task.CompletedTask;
    }

    public Task<int> CleanupExpiredUploadSessionsAsync(TimeSpan maxAge, CancellationToken ct = default)
    {
        if (!Directory.Exists(_stagingPath))
            return Task.FromResult(0);

        var cutoff = DateTime.UtcNow - maxAge;
        var deleted = 0;

        foreach (var dir in Directory.EnumerateDirectories(_stagingPath))
        {
            ct.ThrowIfCancellationRequested();
            try
            {
                var latestWrite = Directory.EnumerateFiles(dir)
                    .Select(File.GetLastWriteTimeUtc)
                    .DefaultIfEmpty(Directory.GetLastWriteTimeUtc(dir))
                    .Max();

                if (latestWrite <= cutoff)
                {
                    Directory.Delete(dir, recursive: true);
                    deleted++;
                }
            }
            catch
            {
                // Skip sessions with active file handles; they will be rechecked on the next sweep
            }
        }

        return Task.FromResult(deleted);
    }

    // Prevents path traversal by ensuring any resolved key stays inside _rootPath
    private string ResolveSafePath(string storedFileKey)
    {
        var relative = storedFileKey.Replace('/', Path.DirectorySeparatorChar);
        var fullPath = Path.GetFullPath(Path.Combine(_rootPath, relative));

        if (!fullPath.StartsWith(_rootPath + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Invalid storage key path.");

        return fullPath;
    }

    private string ResolveSafeStagingSessionPath(Guid uploadId)
    {
        var fullPath = Path.GetFullPath(Path.Combine(_stagingPath, uploadId.ToString("N")));
        if (!fullPath.StartsWith(_stagingPath + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Invalid staging session path.");

        return fullPath;
    }

    private string ResolveSafeStagedFilePath(Guid uploadId, int fileIndex)
    {
        if (fileIndex < 0)
            throw new ArgumentOutOfRangeException(nameof(fileIndex));

        var sessionDir = ResolveSafeStagingSessionPath(uploadId);
        return Path.Combine(sessionDir, $"{fileIndex}.part");
    }
}