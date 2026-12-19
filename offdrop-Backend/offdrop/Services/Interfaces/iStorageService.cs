using offdrop.Options;

namespace offdrop.Services.Interfaces;

public interface IStorageService
{
    Task<string> SaveFileAsync(Guid transferId, IFormFile file, CancellationToken ct = default);
    Task<Stream?> OpenReadAsync(string storedFileKey, CancellationToken ct = default);

    // Takes keys rather than folder paths so switching to object storage (Supabase) later is seamless
    Task DeleteFilesAsync(IEnumerable<string> storedFileKeys, CancellationToken ct = default);

    Task InitializeUploadSessionAsync(UploadSessionManifest manifest, CancellationToken ct = default);
    Task<UploadSessionManifest?> GetUploadSessionAsync(Guid uploadId, CancellationToken ct = default);
    Task<(UploadSessionManifest? Manifest, bool AlreadyCompleting)> TryBeginUploadCompletionAsync(
        Guid uploadId, CancellationToken ct = default);
    Task<(long ReceivedBytes, string? Error, int StatusCode)> WriteUploadChunkAsync(
        Guid uploadId,
        int fileIndex,
        long offset,
        Stream chunkStream,
        long maxAllowedFileBytes,
        long maxChunkBytes,
        CancellationToken ct = default);
    Task<long?> GetStagedFileLengthAsync(Guid uploadId, int fileIndex, CancellationToken ct = default);
    Task<Stream?> OpenStagedFileReadAsync(Guid uploadId, int fileIndex, CancellationToken ct = default);
    Task<string> CommitStagedFileAsync(
        Guid uploadId, int fileIndex, Guid transferId, string originalFileName, CancellationToken ct = default);
    Task DeleteUploadSessionAsync(Guid uploadId, CancellationToken ct = default);
    Task<int> CleanupExpiredUploadSessionsAsync(TimeSpan maxAge, CancellationToken ct = default);
}