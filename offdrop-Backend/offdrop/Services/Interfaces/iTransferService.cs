using offdrop.DTOs.Transfers;

namespace offdrop.Services.Interfaces;

public interface ITransferService
{
    Task<(TransferDto? Data, string? Error, int StatusCode)> CreateTransferAsync(
        Guid senderId, CreateTransferRequest req, CancellationToken ct = default);

    Task<List<TransferDto>> GetInboxAsync(Guid userId, CancellationToken ct = default);
    Task<List<TransferDto>> GetSentAsync(Guid userId, CancellationToken ct = default);

    Task<(TransferDto? Data, string? Error, int StatusCode)> ApproveAsync(
        Guid transferId, Guid userId, CancellationToken ct = default);

    Task<(string? Error, int StatusCode)> RejectAsync(
        Guid transferId, Guid userId, CancellationToken ct = default);

    Task<(string? Error, int StatusCode)> CancelAsync(
        Guid transferId, Guid userId, CancellationToken ct = default);

    Task<(TransferDto? Data, string? Error, int StatusCode)> DeleteFilesAsync(
        Guid transferId, Guid userId, DeleteTransferFilesRequest req, CancellationToken ct = default);

    Task<(int DeletedCount, string? Error, int StatusCode)> DeleteApprovedTransfersAsync(
        Guid userId, BulkDeleteTransfersRequest req, CancellationToken ct = default);

    Task<(int DeletedCount, string? Error, int StatusCode)> DeleteSentHistoryAsync(
        Guid userId, BulkDeleteTransfersRequest req, CancellationToken ct = default);

    Task<(FileDownloadResult? Data, string? Error, int StatusCode)> DownloadFileAsync(
        Guid transferId, Guid fileId, Guid userId, CancellationToken ct = default);
}