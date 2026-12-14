using Microsoft.EntityFrameworkCore;
using offdrop.Entities;

namespace offdrop.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Transfer> Transfers => Set<Transfer>();
    public DbSet<TransferFile> TransferFiles => Set<TransferFile>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>(entity =>
        {
            entity.HasIndex(u => u.Email).IsUnique();
            entity.HasIndex(u => u.Handle).IsUnique();
            entity.Property(u => u.Handle).HasMaxLength(20).IsRequired();
            entity.Property(u => u.Email).HasMaxLength(255).IsRequired();
            entity.Property(u => u.DisplayName).HasMaxLength(50).IsRequired();
        });

        modelBuilder.Entity<Transfer>(entity =>
        {
            entity.Property(t => t.Title).HasMaxLength(100);
            entity.Property(t => t.Description).HasMaxLength(500);
            entity.Property(t => t.Note).HasMaxLength(500);

            // Restrict prevents SQL Server multiple-cascade-path errors since both FKs reference Users
            entity.HasOne(t => t.Sender)
                  .WithMany()
                  .HasForeignKey(t => t.SenderId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(t => t.Recipient)
                  .WithMany()
                  .HasForeignKey(t => t.RecipientId)
                  .OnDelete(DeleteBehavior.Restrict);

            // Supports fast inbox/sent queries, storage cap sums, and the 15-min cleanup sweep
            entity.HasIndex(t => new { t.RecipientId, t.Status });
            entity.HasIndex(t => new { t.SenderId, t.Status });
            entity.HasIndex(t => new { t.Status, t.ExpiresAt });
        });

        modelBuilder.Entity<TransferFile>(entity =>
        {
            entity.Property(f => f.OriginalFileName).HasMaxLength(255).IsRequired();
            entity.Property(f => f.StoredFileKey).HasMaxLength(255).IsRequired();
            entity.Property(f => f.ContentType).HasMaxLength(150).IsRequired();

            entity.HasOne(f => f.Transfer)
                  .WithMany(t => t.Files)
                  .HasForeignKey(f => f.TransferId)
                  .OnDelete(DeleteBehavior.Cascade);
        });
    }
}