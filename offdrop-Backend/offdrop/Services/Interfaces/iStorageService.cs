namespace offdrop.Services.Interfaces;

public interface IStorageService
{
    Task<string> SaveFileAsync(Guid transferId, IFormFile file, CancellationToken ct = default);
    Task<Stream?> OpenReadAsync(string storedFileKey, CancellationToken ct = default);

    // Takes keys rather than folder paths so switching to object storage (Supabase) later is seamless
    Task DeleteFilesAsync(IEnumerable<string> storedFileKeys, CancellationToken ct = default);
}