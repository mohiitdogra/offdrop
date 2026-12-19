using System.IO.Compression;

namespace offdrop.Services;

/// <summary>
/// Validates uploaded files against harmful executable/script formats (including inside .zip archives)
/// and classifies bundles that warrant a recipient trust warning.
/// </summary>
public static class FileSafetyPolicy
{
    public const string DefaultCautionMessage =
        "This bundle might contain harmful files. Accept only if you trust the sender.";

    private const int MaxZipEntriesToInspect = 5000;

    private static readonly HashSet<string> ArchiveExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".zip", ".rar", ".7z", ".tar", ".gz", ".tgz", ".bz2", ".xz", ".zst", ".cab", ".iso", ".img"
    };

    private static readonly HashSet<string> PackageExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".apk", ".ipa", ".dmg", ".pkg", ".deb", ".rpm", ".appimage", ".jar", ".war"
    };

    private static readonly HashSet<string> MacroDocumentExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".docm", ".xlsm", ".pptm", ".dotm", ".xlam"
    };

    private static readonly HashSet<string> ScriptAndWebExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".py", ".rb", ".pl", ".php",
        ".html", ".htm", ".xhtml", ".svg", ".xml", ".sql", ".wasm",
        ".cs", ".java", ".c", ".cpp", ".h", ".go", ".rs", ".swift", ".kt"
    };

    private static readonly HashSet<string> SafeExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        // Images (SVG intentionally excluded because it can embed scripts)
        ".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".bmp", ".ico", ".tif", ".tiff", ".heic", ".heif",
        // Documents & plain notes
        ".pdf", ".txt", ".md", ".markdown", ".rtf", ".csv", ".tsv", ".log",
        ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
        ".odt", ".ods", ".odp", ".pages", ".numbers", ".key", ".epub",
        // Audio & video
        ".mp3", ".wav", ".ogg", ".flac", ".aac", ".m4a", ".opus",
        ".mp4", ".mov", ".webm", ".mkv", ".avi", ".m4v",
        // Passive data & fonts
        ".json", ".yaml", ".yml", ".toml", ".ttf", ".otf", ".woff", ".woff2"
    };

    public static string NormalizeExtension(string? fileName)
    {
        var trimmed = (fileName ?? string.Empty).TrimStart().TrimEnd(' ', '.');
        return Path.GetExtension(trimmed).ToLowerInvariant();
    }

    public static Task<string?> ValidateUploadFileAsync(
        IFormFile file,
        IEnumerable<string> blockedExtensions,
        CancellationToken ct = default)
    {
        return ValidateUploadSourceAsync(
            () => Task.FromResult<Stream?>(file.OpenReadStream()),
            file.FileName,
            file.ContentType,
            file.Length,
            blockedExtensions,
            ct);
    }

    public static async Task<string?> ValidateUploadSourceAsync(
        Func<Task<Stream?>> openStreamAsync,
        string fileName,
        string? contentType,
        long fileLength,
        IEnumerable<string> blockedExtensions,
        CancellationToken ct = default)
    {
        var blockedSet = blockedExtensions as HashSet<string>
            ?? new HashSet<string>(blockedExtensions, StringComparer.OrdinalIgnoreCase);

        var ext = NormalizeExtension(fileName);
        if (!string.IsNullOrEmpty(ext) && blockedSet.Contains(ext))
        {
            return $"File type '{ext}' is blocked for security because it can execute harmful commands.";
        }

        var magicError = await CheckExecutableMagicBytesAsync(openStreamAsync, fileName, fileLength, ct);
        if (magicError is not null)
        {
            return magicError;
        }

        var isZipContentType =
            string.Equals(contentType, "application/zip", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(contentType, "application/x-zip-compressed", StringComparison.OrdinalIgnoreCase);

        if (ext == ".zip" || isZipContentType)
        {
            return await ValidateZipArchiveAsync(openStreamAsync, fileName, blockedSet, ct);
        }

        return null;
    }

    public static (bool RequiresCaution, string? Reason) AssessFileCaution(
        string fileName,
        string? contentType)
    {
        var ext = NormalizeExtension(fileName);
        var mime = (contentType ?? string.Empty).Trim().ToLowerInvariant();

        if (ArchiveExtensions.Contains(ext) || mime is "application/zip" or "application/x-zip-compressed" or "application/x-rar-compressed" or "application/x-7z-compressed")
            return (true, "Archive");

        if (PackageExtensions.Contains(ext))
            return (true, "Installer / Package");

        if (MacroDocumentExtensions.Contains(ext))
            return (true, "Macro document");

        if (ScriptAndWebExtensions.Contains(ext) || mime is "image/svg+xml" or "text/html" or "application/javascript" or "text/javascript")
            return (true, "Code / Script");

        if (!string.IsNullOrEmpty(ext) && SafeExtensions.Contains(ext))
            return (false, null);

        return (true, "Unverified format");
    }

    public static (bool HasCautionFiles, string? CautionMessage) AssessBundleCaution(
        IEnumerable<(bool RequiresCaution, string? Reason)> assessments)
    {
        var anyCaution = assessments.Any(a => a.RequiresCaution);
        return anyCaution ? (true, DefaultCautionMessage) : (false, null);
    }

    private static async Task<string?> CheckExecutableMagicBytesAsync(
        Func<Task<Stream?>> openStreamAsync,
        string fileName,
        long fileLength,
        CancellationToken ct)
    {
        if (fileLength < 4) return null;

        await using var stream = await openStreamAsync();
        if (stream is null) return $"File '{fileName}' could not be read.";

        var header = new byte[(int)Math.Min(64L, fileLength)];
        var read = await ReadUpToAsync(stream, header, ct);
        if (read < 4) return null;

        // ELF executable/shared object signature
        if (header[0] == 0x7F && header[1] == (byte)'E' && header[2] == (byte)'L' && header[3] == (byte)'F')
            return $"'{fileName}' appears to be an executable binary and is blocked for security.";

        // Windows PE header check ("MZ" + PE\0\0 at e_lfanew)
        if (read >= 64 && header[0] == (byte)'M' && header[1] == (byte)'Z')
        {
            var peOffset = BitConverter.ToInt32(header, 0x3C);
            if (peOffset >= 64 && peOffset <= fileLength - 4 && peOffset <= 4096 && stream.CanSeek)
            {
                stream.Position = peOffset;
                var sig = new byte[4];
                if (await ReadUpToAsync(stream, sig, ct) == 4 &&
                    sig[0] == (byte)'P' && sig[1] == (byte)'E' && sig[2] == 0 && sig[3] == 0)
                {
                    return $"'{fileName}' appears to be a Windows executable and is blocked for security.";
                }
            }
        }

        return null;
    }

    private static async Task<string?> ValidateZipArchiveAsync(
        Func<Task<Stream?>> openStreamAsync,
        string fileName,
        HashSet<string> blockedSet,
        CancellationToken ct)
    {
        try
        {
            await using var stream = await openStreamAsync();
            if (stream is null)
                return $"'{fileName}' could not be read as a valid ZIP archive.";

            using var archive = new ZipArchive(stream, ZipArchiveMode.Read, leaveOpen: false);

            var count = 0;
            foreach (var entry in archive.Entries)
            {
                ct.ThrowIfCancellationRequested();
                if (++count > MaxZipEntriesToInspect)
                    return $"Archive '{fileName}' contains too many entries to verify safely.";

                if (string.IsNullOrEmpty(entry.Name))
                    continue;

                var entryExt = NormalizeExtension(entry.Name);
                if (!string.IsNullOrEmpty(entryExt) && blockedSet.Contains(entryExt))
                {
                    return $"Archive '{fileName}' contains blocked file '{entry.FullName}' ({entryExt}).";
                }
            }
        }
        catch (InvalidDataException)
        {
            return $"'{fileName}' could not be read as a valid ZIP archive.";
        }

        return null;
    }

    private static async Task<int> ReadUpToAsync(Stream stream, byte[] buffer, CancellationToken ct)
    {
        var total = 0;
        while (total < buffer.Length)
        {
            var n = await stream.ReadAsync(buffer.AsMemory(total, buffer.Length - total), ct);
            if (n == 0) break;
            total += n;
        }
        return total;
    }
}
