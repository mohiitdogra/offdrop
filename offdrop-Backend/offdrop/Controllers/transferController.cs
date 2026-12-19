using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using offdrop.DTOs.Transfers;
using offdrop.Services.Interfaces;

namespace offdrop.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class TransfersController(ITransferService transferService) : ControllerBase
{
    private Guid GetUserId() => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpPost]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> Create([FromForm] CreateTransferRequest req, CancellationToken ct)
    {
        var (data, error, statusCode) = await transferService.CreateTransferAsync(GetUserId(), req, ct);
        return error is not null
            ? StatusCode(statusCode, new { message = error })
            : StatusCode(statusCode, data);
    }

    [HttpPost("uploads/init")]
    public async Task<IActionResult> InitUpload([FromBody] InitUploadRequest req, CancellationToken ct)
    {
        var (data, error, statusCode) = await transferService.InitUploadAsync(GetUserId(), req, ct);
        return error is not null
            ? StatusCode(statusCode, new { message = error })
            : Ok(data);
    }

    [HttpPost("uploads/{uploadId:guid}/chunk")]
    [RequestSizeLimit(16 * 1024 * 1024)]
    public async Task<IActionResult> UploadChunk(
        Guid uploadId,
        [FromQuery] int fileIndex,
        [FromQuery] long offset,
        CancellationToken ct)
    {
        var (data, error, statusCode) = await transferService.UploadChunkAsync(
            GetUserId(), uploadId, fileIndex, offset, Request.Body, Request.ContentLength, ct);

        return error is not null
            ? StatusCode(statusCode, new { message = error })
            : Ok(data);
    }

    [HttpPost("uploads/{uploadId:guid}/complete")]
    public async Task<IActionResult> CompleteUpload(Guid uploadId, CancellationToken ct)
    {
        var (data, error, statusCode) = await transferService.CompleteUploadAsync(GetUserId(), uploadId, ct);
        return error is not null
            ? StatusCode(statusCode, new { message = error })
            : StatusCode(statusCode, data);
    }

    [HttpPost("uploads/{uploadId:guid}/cancel")]
    public async Task<IActionResult> CancelUpload(Guid uploadId, CancellationToken ct)
    {
        var (error, statusCode) = await transferService.CancelUploadAsync(GetUserId(), uploadId, ct);
        return error is not null
            ? StatusCode(statusCode, new { message = error })
            : Ok(new { message = "Upload session cancelled." });
    }

    [HttpGet("inbox")]
    public async Task<IActionResult> Inbox(CancellationToken ct)
    {
        var items = await transferService.GetInboxAsync(GetUserId(), ct);
        return Ok(items);
    }

    [HttpGet("sent")]
    public async Task<IActionResult> Sent(CancellationToken ct)
    {
        var items = await transferService.GetSentAsync(GetUserId(), ct);
        return Ok(items);
    }

    [HttpPost("{id:guid}/approve")]
    public async Task<IActionResult> Approve(Guid id, CancellationToken ct)
    {
        var (data, error, statusCode) = await transferService.ApproveAsync(id, GetUserId(), ct);
        return error is not null
            ? StatusCode(statusCode, new { message = error })
            : Ok(data);
    }

    [HttpPost("{id:guid}/reject")]
    public async Task<IActionResult> Reject(Guid id, CancellationToken ct)
    {
        var (error, statusCode) = await transferService.RejectAsync(id, GetUserId(), ct);
        return error is not null
            ? StatusCode(statusCode, new { message = error })
            : Ok(new { message = "Transfer rejected and files deleted." });
    }

    [HttpPost("{id:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid id, CancellationToken ct)
    {
        var (error, statusCode) = await transferService.CancelAsync(id, GetUserId(), ct);
        return error is not null
            ? StatusCode(statusCode, new { message = error })
            : Ok(new { message = "Transfer cancelled and files deleted." });
    }

    [HttpPost("{id:guid}/files/delete")]
    public async Task<IActionResult> DeleteFiles(
        Guid id,
        [FromBody] DeleteTransferFilesRequest req,
        CancellationToken ct)
    {
        var (data, error, statusCode) = await transferService.DeleteFilesAsync(id, GetUserId(), req, ct);
        return error is not null
            ? StatusCode(statusCode, new { message = error })
            : Ok(data);
    }

    [HttpPost("delete")]
    public async Task<IActionResult> DeleteApproved(
        [FromBody] BulkDeleteTransfersRequest req,
        CancellationToken ct)
    {
        var (deletedCount, error, statusCode) = await transferService.DeleteApprovedTransfersAsync(GetUserId(), req, ct);
        return error is not null
            ? StatusCode(statusCode, new { message = error })
            : Ok(new { deletedCount, message = $"Deleted {deletedCount} bundle(s)." });
    }

    [HttpPost("sent/delete")]
    public async Task<IActionResult> DeleteSentHistory(
        [FromBody] BulkDeleteTransfersRequest req,
        CancellationToken ct)
    {
        var (deletedCount, error, statusCode) = await transferService.DeleteSentHistoryAsync(GetUserId(), req, ct);
        return error is not null
            ? StatusCode(statusCode, new { message = error })
            : Ok(new { deletedCount, message = $"Removed {deletedCount} sent record(s) from database." });
    }

    [HttpGet("{id:guid}/files/{fileId:guid}/download")]
    public async Task<IActionResult> Download(Guid id, Guid fileId, CancellationToken ct)
    {
        var (data, error, statusCode) = await transferService.DownloadFileAsync(id, fileId, GetUserId(), ct);
        if (error is not null)
            return StatusCode(statusCode, new { message = error });

        // FileStreamResult streams directly to the client and disposes the underlying stream when finished
        return File(data!.Stream, data.ContentType, data.OriginalFileName, enableRangeProcessing: true);
    }
}