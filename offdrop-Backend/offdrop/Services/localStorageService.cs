using Microsoft.Extensions.Options;
using offdrop.Options;
using offdrop.Services.Interfaces;

namespace offdrop.Services;

public class LocalStorageService : IStorageService
{
    private readonly string _rootPath;

    public LocalStorageService(IOptions<StorageOptions> options, IWebHostEnvironment env)
    {
        var configured = options.Value.LocalStoragePath;
        _rootPath = Path.GetFullPath(
            Path.IsPathRooted(configured)
                ? configured
                : Path.Combine(env.ContentRootPath, configured));

        Directory.CreateDirectory(_rootPath);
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

    // Prevents path traversal by ensuring any resolved key stays inside _rootPath
    private string ResolveSafePath(string storedFileKey)
    {
        var relative = storedFileKey.Replace('/', Path.DirectorySeparatorChar);
        var fullPath = Path.GetFullPath(Path.Combine(_rootPath, relative));

        if (!fullPath.StartsWith(_rootPath + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Invalid storage key path.");

        return fullPath;
    }
}