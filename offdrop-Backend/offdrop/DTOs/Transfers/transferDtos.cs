using System.ComponentModel.DataAnnotations;

namespace offdrop.DTOs.Transfers;

// Class (not record) so ASP.NET Core's [FromForm] model binder can populate multipart form fields + files
public class CreateTransferRequest
{
    public string RecipientHandle { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? Title { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }

    public string? Note { get; set; }
    public List<IFormFile> Files { get; set; } = [];
}

public record TransferFileDto(
    Guid Id,
    string OriginalFileName,
    string ContentType,
    long FileSizeBytes,
    int DownloadCount,
    bool RequiresCaution = false,
    string? CautionReason = null
);

public record TransferDto(
    Guid Id,
    string SenderHandle,
    string SenderDisplayName,
    string RecipientHandle,
    string RecipientDisplayName,
    string? Note,
    long TotalSizeBytes,
    string Status,
    DateTime CreatedAt,
    DateTime? ApprovedAt,
    DateTime ExpiresAt,
    List<TransferFileDto> Files,
    string? Title,
    string? Description,
    bool HasCautionFiles = false,
    string? CautionMessage = null
);

public record DeleteTransferFilesRequest(List<Guid> FileIds);

public record BulkDeleteTransfersRequest(List<Guid> TransferIds);

public record FileDownloadResult(Stream Stream, string ContentType, string OriginalFileName);

public record InitUploadFileItem(
    string FileName,
    string? ContentType,
    long FileSizeBytes
);

public record InitUploadRequest(
    string RecipientHandle,
    string? Title,
    string? Description,
    string? Note,
    List<InitUploadFileItem> Files
);

public record InitUploadResponse(
    Guid UploadId,
    int ChunkSizeBytes
);

public record UploadChunkResponse(
    Guid UploadId,
    int FileIndex,
    long ReceivedBytes
);