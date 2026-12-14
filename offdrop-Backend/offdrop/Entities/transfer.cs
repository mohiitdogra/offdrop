using System.ComponentModel.DataAnnotations;

namespace offdrop.Entities;

public enum TransferStatus
{
    Pending = 0,
    Approved = 1,
    Rejected = 2,
    Cancelled = 3,
    Expired = 4
}

// Parent submission containing 1–5 files sharing one lifecycle
public class Transfer
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid SenderId { get; set; }
    public User Sender { get; set; } = null!;

    public Guid RecipientId { get; set; }
    public User Recipient { get; set; } = null!;

    [MaxLength(100)]
    public string? Title { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }

    public string? Note { get; set; }

    // Cached sum of child file sizes so we can enforce the 800 MB cap with a fast DB query
    public long TotalSizeBytes { get; set; }

    public TransferStatus Status { get; set; } = TransferStatus.Pending;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ApprovedAt { get; set; }

    // Starts at CreatedAt + 3 days; shifts to UtcNow + 24 hours on approval
    public DateTime ExpiresAt { get; set; } = DateTime.UtcNow.AddDays(3);

    public ICollection<TransferFile> Files { get; set; } = [];
}

// Individual file belonging to a Transfer
public class TransferFile
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid TransferId { get; set; }
    public Transfer Transfer { get; set; } = null!;

    public string OriginalFileName { get; set; } = string.Empty;

    // Provider-agnostic key (e.g., "{transferId}/{fileGuid}.ext" locally or in Supabase)
    public string StoredFileKey { get; set; } = string.Empty;

    public string ContentType { get; set; } = "application/octet-stream";
    public long FileSizeBytes { get; set; }
    public int DownloadCount { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}