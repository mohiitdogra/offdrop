// Groups this class under the Entities folder namespace for database models
namespace offdrop.Entities;

// Represents the 'Users' table in the database
public class User
{
    // Primary key: unique identifier automatically generated for each new user
    public Guid Id { get; set; } = Guid.NewGuid();

    // User's email address used for logging in (must be unique in the DB)
    public string Email { get; set; } = string.Empty;

    // Securely hashed version of the user's password (never stores plain text)
    public string PasswordHash { get; set; } = string.Empty;

    // Unique username/ID that other users type to send files to this user
    public string Handle { get; set; } = string.Empty;

    // Friendly name shown in the UI and on incoming file reviews
    public string DisplayName { get; set; } = string.Empty;

    // UTC timestamp recording when the account was created
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}