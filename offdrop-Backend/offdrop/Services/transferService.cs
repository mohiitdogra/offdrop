using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using offdrop.Data;
using offdrop.DTOs.Transfers;
using offdrop.Entities;
using offdrop.Options;
using offdrop.Services.Interfaces;

namespace offdrop.Services;

public class TransferService(
    AppDbContext db,
    IStorageService storage,
    IOptions<StorageOptions> storageOptions) : ITransferService
{
    private readonly StorageOptions _opts = storageOptions.Value;

    public async Task<(TransferDto? Data, string? Error, int StatusCode)> CreateTransferAsync(
        Guid senderId, CreateTransferRequest req, CancellationToken ct = default)
    {
        if (req.Files is null || req.Files.Count == 0)
            return (null, "Attach at least one file.", 400);

        if (req.Files.Count > _opts.MaxFilesPerSubmission)
            return (null, $"You can attach at most {_opts.MaxFilesPerSubmission} files per drop.", 400);

        var title = string.IsNullOrWhiteSpace(req.Title) ? null : req.Title.Trim();
        if (title is not null && title.Length > 100)
            return (null, "Bundle title cannot exceed 100 characters.", 400);

        var description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim();
        if (description is not null && description.Length > 500)
            return (null, "Description cannot exceed 500 characters.", 400);

        var note = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim();
        if (note is not null && note.Length > 500)
            return (null, "Note cannot exceed 500 characters.", 400);

        long totalSize = 0;
        var blockedSet = new HashSet<string>(_opts.BlockedExtensions, StringComparer.OrdinalIgnoreCase);
        foreach (var file in req.Files)
        {
            if (file.Length == 0)
                return (null, $"File '{file.FileName}' is empty.", 400);

            if (file.Length > _opts.MaxIndividualFileBytes)
                return (null, $"'{file.FileName}' exceeds the {_opts.MaxIndividualFileMb} MB individual file limit.", 400);

            var safetyError = await FileSafetyPolicy.ValidateUploadFileAsync(file, blockedSet, ct);
            if (safetyError is not null)
                return (null, safetyError, 400);

            totalSize += file.Length;
        }

        if (totalSize > _opts.MaxSubmissionBytes)
            return (null, $"Total submission size exceeds the {_opts.MaxSubmissionMb} MB limit.", 400);

        var normalizedHandle = req.RecipientHandle.Trim().TrimStart('@').ToLowerInvariant();
        var recipient = await db.Users.FirstOrDefaultAsync(u => u.Handle == normalizedHandle, ct);
        if (recipient is null)
            return (null, $"User '@{normalizedHandle}' was not found.", 404);

        // Count all Pending + Approved rows (even recently expired ones still awaiting the 15-min cleanup sweep)
        var currentUsedBytes = await db.Transfers
            .Where(t => t.Status == TransferStatus.Pending || t.Status == TransferStatus.Approved)
            .SumAsync(t => (long?)t.TotalSizeBytes, ct) ?? 0L;

        if (currentUsedBytes + totalSize > _opts.OperationalTargetBytes)
            return (null, "Storage capacity is currently full. Please try again later.", 507);

        var sender = await db.Users.FindAsync([senderId], ct);
        if (sender is null)
            return (null, "Sender account not found.", 401);

        var now = DateTime.UtcNow;
        var transfer = new Transfer
        {
            SenderId = senderId,
            RecipientId = recipient.Id,
            Title = title,
            Description = description,
            Note = note,
            TotalSizeBytes = totalSize,
            Status = TransferStatus.Pending,
            CreatedAt = now,
            ExpiresAt = now.AddDays(_opts.PendingExpiryDays)
        };

        var savedKeys = new List<string>();
        try
        {
            foreach (var file in req.Files)
            {
                var key = await storage.SaveFileAsync(transfer.Id, file, ct);
                savedKeys.Add(key);

                transfer.Files.Add(new TransferFile
                {
                    TransferId = transfer.Id,
                    OriginalFileName = Path.GetFileName(file.FileName),
                    StoredFileKey = key,
                    ContentType = string.IsNullOrWhiteSpace(file.ContentType)
                        ? "application/octet-stream"
                        : file.ContentType[..Math.Min(file.ContentType.Length, 150)],
                    FileSizeBytes = file.Length,
                    CreatedAt = now
                });
            }

            db.Transfers.Add(transfer);
            await db.SaveChangesAsync(ct);
        }
        catch
        {
            // Roll back any files already written to storage if a later file or DB save fails
            if (savedKeys.Count > 0)
                await storage.DeleteFilesAsync(savedKeys, CancellationToken.None);
            throw;
        }

        transfer.Sender = sender;
        transfer.Recipient = recipient;
        return (MapToDto(transfer), null, 201);
    }

    public async Task<List<TransferDto>> GetInboxAsync(Guid userId, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;

        // Filter out already-expired transfers immediately without waiting for the background cleanup job
        var transfers = await db.Transfers
            .AsNoTracking()
            .Include(t => t.Sender)
            .Include(t => t.Recipient)
            .Include(t => t.Files)
            .Where(t => t.RecipientId == userId
                     && (t.Status == TransferStatus.Pending || t.Status == TransferStatus.Approved)
                     && t.ExpiresAt > now)
            .OrderByDescending(t => t.CreatedAt)
            .ToListAsync(ct);

        return transfers.Select(MapToDto).ToList();
    }

    public async Task<List<TransferDto>> GetSentAsync(Guid userId, CancellationToken ct = default)
    {
        var transfers = await db.Transfers
            .AsNoTracking()
            .Include(t => t.Sender)
            .Include(t => t.Recipient)
            .Include(t => t.Files)
            .Where(t => t.SenderId == userId)
            .OrderByDescending(t => t.CreatedAt)
            .ToListAsync(ct);

        return transfers.Select(MapToDto).ToList();
    }

    public async Task<(TransferDto? Data, string? Error, int StatusCode)> ApproveAsync(
        Guid transferId, Guid userId, CancellationToken ct = default)
    {
        var transfer = await db.Transfers
            .Include(t => t.Sender)
            .Include(t => t.Recipient)
            .Include(t => t.Files)
            .FirstOrDefaultAsync(t => t.Id == transferId, ct);

        if (transfer is null)
            return (null, "Transfer not found.", 404);

        if (transfer.RecipientId != userId)
            return (null, "Only the recipient can approve this transfer.", 403);

        if (transfer.Status != TransferStatus.Pending)
            return (null, $"Transfer cannot be approved because it is {transfer.Status}.", 400);

        var now = DateTime.UtcNow;
        if (transfer.ExpiresAt <= now)
            return (null, "This transfer has expired.", 410);

        transfer.Status = TransferStatus.Approved;
        transfer.ApprovedAt = now;
        transfer.ExpiresAt = now.AddHours(_opts.ApprovedExpiryHours);

        await db.SaveChangesAsync(ct);
        return (MapToDto(transfer), null, 200);
    }

    public async Task<(string? Error, int StatusCode)> RejectAsync(
        Guid transferId, Guid userId, CancellationToken ct = default)
    {
        var transfer = await db.Transfers
            .Include(t => t.Files)
            .FirstOrDefaultAsync(t => t.Id == transferId, ct);

        if (transfer is null)
            return ("Transfer not found.", 404);

        if (transfer.RecipientId != userId)
            return ("Only the recipient can reject this transfer.", 403);

        if (transfer.Status != TransferStatus.Pending)
            return ($"Transfer cannot be rejected because it is {transfer.Status}.", 400);

        await storage.DeleteFilesAsync(transfer.Files.Select(f => f.StoredFileKey), ct);

        transfer.Status = TransferStatus.Rejected;
        transfer.ExpiresAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        return (null, 200);
    }

    public async Task<(string? Error, int StatusCode)> CancelAsync(
        Guid transferId, Guid userId, CancellationToken ct = default)
    {
        var transfer = await db.Transfers
            .Include(t => t.Files)
            .FirstOrDefaultAsync(t => t.Id == transferId, ct);

        if (transfer is null)
            return ("Transfer not found.", 404);

        if (transfer.SenderId != userId)
            return ("Only the sender can cancel this transfer.", 403);

        if (transfer.Status != TransferStatus.Pending)
            return ($"Transfer can only be cancelled while Pending (currently {transfer.Status}).", 400);

        await storage.DeleteFilesAsync(transfer.Files.Select(f => f.StoredFileKey), ct);

        transfer.Status = TransferStatus.Cancelled;
        transfer.ExpiresAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        return (null, 200);
    }

    public async Task<(TransferDto? Data, string? Error, int StatusCode)> DeleteFilesAsync(
        Guid transferId, Guid userId, DeleteTransferFilesRequest req, CancellationToken ct = default)
    {
        if (req.FileIds is null || req.FileIds.Count == 0)
            return (null, "Select at least one file to delete.", 400);

        var transfer = await db.Transfers
            .Include(t => t.Sender)
            .Include(t => t.Recipient)
            .Include(t => t.Files)
            .FirstOrDefaultAsync(t => t.Id == transferId, ct);

        if (transfer is null)
            return (null, "Transfer not found.", 404);

        if (transfer.RecipientId != userId)
            return (null, "Only the recipient can delete files from this transfer.", 403);

        if (transfer.Status != TransferStatus.Approved)
            return (null, "Files can only be deleted after the transfer is approved.", 400);

        var fileIdSet = req.FileIds.ToHashSet();
        var filesToDelete = transfer.Files.Where(f => fileIdSet.Contains(f.Id)).ToList();
        if (filesToDelete.Count == 0)
            return (null, "No matching files found in this transfer.", 404);

        await storage.DeleteFilesAsync(filesToDelete.Select(f => f.StoredFileKey), ct);

        foreach (var file in filesToDelete)
        {
            transfer.Files.Remove(file);
        }
        db.TransferFiles.RemoveRange(filesToDelete);

        transfer.TotalSizeBytes = transfer.Files.Sum(f => f.FileSizeBytes);
        if (transfer.Files.Count == 0)
        {
            transfer.Status = TransferStatus.Expired;
            transfer.ExpiresAt = DateTime.UtcNow;
        }

        await db.SaveChangesAsync(ct);
        return (MapToDto(transfer), null, 200);
    }

    public async Task<(int DeletedCount, string? Error, int StatusCode)> DeleteApprovedTransfersAsync(
        Guid userId, BulkDeleteTransfersRequest req, CancellationToken ct = default)
    {
        if (req.TransferIds is null || req.TransferIds.Count == 0)
            return (0, "Select at least one bundle to delete.", 400);

        var targetIds = req.TransferIds.Distinct().ToList();
        var transfers = await db.Transfers
            .Include(t => t.Files)
            .Where(t => t.RecipientId == userId && targetIds.Contains(t.Id))
            .ToListAsync(ct);

        if (transfers.Count == 0)
            return (0, "No matching bundles found.", 404);

        if (transfers.Any(t => t.Status != TransferStatus.Approved))
            return (0, "Only approved bundles can be deleted.", 400);

        var now = DateTime.UtcNow;
        foreach (var transfer in transfers)
        {
            await storage.DeleteFilesAsync(transfer.Files.Select(f => f.StoredFileKey), ct);
            transfer.Status = TransferStatus.Expired;
            transfer.ExpiresAt = now;
        }

        await db.SaveChangesAsync(ct);
        return (transfers.Count, null, 200);
    }

    public async Task<(int DeletedCount, string? Error, int StatusCode)> DeleteSentHistoryAsync(
        Guid userId, BulkDeleteTransfersRequest req, CancellationToken ct = default)
    {
        if (req.TransferIds is null || req.TransferIds.Count == 0)
            return (0, "Select at least one sent bundle to delete.", 400);

        var targetIds = req.TransferIds.Distinct().ToList();
        var transfers = await db.Transfers
            .Include(t => t.Files)
            .Where(t => t.SenderId == userId && targetIds.Contains(t.Id))
            .ToListAsync(ct);

        if (transfers.Count == 0)
            return (0, "No matching sent bundles found.", 404);

        if (transfers.Any(t => t.Status == TransferStatus.Pending || t.Status == TransferStatus.Approved))
            return (0, "Active pending or approved drops cannot be deleted from history. Cancel pending drops first.", 400);

        // Safety sweep for any expired transfer files not yet removed by the background cleanup job
        var fileKeys = transfers.SelectMany(t => t.Files).Select(f => f.StoredFileKey).ToList();
        if (fileKeys.Count > 0)
            await storage.DeleteFilesAsync(fileKeys, ct);

        db.Transfers.RemoveRange(transfers);
        await db.SaveChangesAsync(ct);

        return (transfers.Count, null, 200);
    }

    public async Task<(FileDownloadResult? Data, string? Error, int StatusCode)> DownloadFileAsync(
        Guid transferId, Guid fileId, Guid userId, CancellationToken ct = default)
    {
        var file = await db.TransferFiles
            .Include(f => f.Transfer)
            .FirstOrDefaultAsync(f => f.Id == fileId && f.TransferId == transferId, ct);

        if (file is null)
            return (null, "File not found.", 404);

        if (file.Transfer.RecipientId != userId)
            return (null, "You do not have permission to download this file.", 403);

        if (file.Transfer.Status != TransferStatus.Approved)
            return (null, "Transfer must be approved before downloading.", 400);

        if (file.Transfer.ExpiresAt <= DateTime.UtcNow)
            return (null, "Download window has expired.", 410);

        var stream = await storage.OpenReadAsync(file.StoredFileKey, ct);
        if (stream is null)
            return (null, "File is no longer available in storage.", 404);

        file.DownloadCount++;
        await db.SaveChangesAsync(ct);

        return (new FileDownloadResult(stream, file.ContentType, file.OriginalFileName), null, 200);
    }

    private static TransferDto MapToDto(Transfer t)
    {
        var assessments = new List<(bool RequiresCaution, string? Reason)>(t.Files.Count);
        var fileDtos = new List<TransferFileDto>(t.Files.Count);

        foreach (var f in t.Files)
        {
            var caution = FileSafetyPolicy.AssessFileCaution(f.OriginalFileName, f.ContentType);
            assessments.Add(caution);
            fileDtos.Add(new TransferFileDto(
                f.Id,
                f.OriginalFileName,
                f.ContentType,
                f.FileSizeBytes,
                f.DownloadCount,
                caution.RequiresCaution,
                caution.Reason
            ));
        }

        var (hasCautionFiles, cautionMessage) = FileSafetyPolicy.AssessBundleCaution(assessments);

        return new TransferDto(
            t.Id,
            t.Sender.Handle,
            t.Sender.DisplayName,
            t.Recipient.Handle,
            t.Recipient.DisplayName,
            t.Note,
            t.TotalSizeBytes,
            t.Status.ToString(),
            t.CreatedAt,
            t.ApprovedAt,
            t.ExpiresAt,
            fileDtos,
            t.Title,
            t.Description,
            hasCautionFiles,
            cautionMessage
        );
    }
}