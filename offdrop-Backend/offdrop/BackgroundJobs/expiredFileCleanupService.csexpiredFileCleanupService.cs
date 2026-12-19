using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using offdrop.Data;
using offdrop.Entities;
using offdrop.Options;
using offdrop.Services.Interfaces;

namespace offdrop.BackgroundJobs;

public class ExpiredFileCleanupService(
    IServiceScopeFactory scopeFactory,
    IOptions<StorageOptions> storageOptions,
    ILogger<ExpiredFileCleanupService> logger) : BackgroundService
{
    private readonly TimeSpan _interval =
        TimeSpan.FromMinutes(Math.Max(1, storageOptions.Value.CleanupIntervalMinutes));

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(_interval);

        // Run an immediate sweep on startup to clear anything that expired while the server was offline
        do
        {
            try
            {
                await CleanupExpiredTransfersAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Error occurred during expired file cleanup sweep.");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    private async Task CleanupExpiredTransfersAsync(CancellationToken ct)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var storage = scope.ServiceProvider.GetRequiredService<IStorageService>();

        var now = DateTime.UtcNow;
        var expiredTransfers = await db.Transfers
            .Include(t => t.Files)
            .Where(t => (t.Status == TransferStatus.Pending || t.Status == TransferStatus.Approved)
                     && t.ExpiresAt <= now)
            .ToListAsync(ct);

        if (expiredTransfers.Count > 0)
        {
            var cleanedCount = 0;
            foreach (var transfer in expiredTransfers)
            {
                try
                {
                    await storage.DeleteFilesAsync(transfer.Files.Select(f => f.StoredFileKey), ct);
                    transfer.Status = TransferStatus.Expired;
                    cleanedCount++;
                }
                catch (Exception ex)
                {
                    // Leave status unchanged so failed file deletions retry on the next 15-minute tick
                    logger.LogError(ex, "Failed to delete storage files for expired transfer {TransferId}.", transfer.Id);
                }
            }

            if (cleanedCount > 0)
            {
                await db.SaveChangesAsync(ct);
                logger.LogInformation("Expired file cleanup removed {Count} transfer(s).", cleanedCount);
            }
        }

        var cleanedStaging = await storage.CleanupExpiredUploadSessionsAsync(TimeSpan.FromHours(2), ct);
        if (cleanedStaging > 0)
        {
            logger.LogInformation("Expired staging cleanup removed {Count} abandoned upload session(s).", cleanedStaging);
        }
    }
}