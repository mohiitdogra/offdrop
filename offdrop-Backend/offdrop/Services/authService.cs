using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using offdrop.Data;
using offdrop.DTOs.Auth;
using offdrop.Entities;
using offdrop.Services.Interfaces;

namespace offdrop.Services;

public partial class AuthService(
    AppDbContext db,
    ITokenService tokenService,
    IMemoryCache cache,
    IEmailService emailService,
    ILogger<AuthService> logger) : IAuthService
{
    private const int OtpExpiryMinutes = 5;
    private const int OtpResendCooldownSeconds = 60;
    private const int MaxOtpAttempts = 5;

    private sealed record PendingOtpEntry(
        byte[] OtpHash,
        DateTime ExpiresAt,
        DateTime LastSentAt,
        int FailedAttempts);

    // Source-generated regex compiled at build time for better performance
    [GeneratedRegex("^[a-z0-9_]{3,20}$")]
    private static partial Regex HandleRegex();

    [GeneratedRegex("[^a-z0-9]+")]
    private static partial Regex NonAlnumRegex();

    [GeneratedRegex("[^a-z]+")]
    private static partial Regex NonLetterRegex();

    private static readonly string[] ReservedSubstrings =
    [
        "admin",
        "administrator",
        "owner",
        "founder",
        "cofounder",
        "superuser",
        "sysadmin",
        "webmaster",
        "moderator",
        "staff",
        "support",
        "helpdesk",
        "official",
        "offdrop",
        "security",
        "system",
        "operator",
        "maintainer",
    ];

    private static readonly HashSet<string> ReservedTokens = new(StringComparer.OrdinalIgnoreCase)
    {
        "mod",
        "root",
        "ceo",
        "cto",
        "cfo",
        "coo",
        "dev",
        "team",
        "host",
        "boss",
        "master",
        "super",
        "corp",
        "noreply",
        "postmaster",
    };

    private static bool ContainsReservedKeyword(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return false;

        var lower = raw.Trim().ToLowerInvariant();
        var compact = NonAlnumRegex().Replace(lower, string.Empty);
        var deLeeted = compact
            .Replace('0', 'o')
            .Replace('1', 'i')
            .Replace('3', 'e')
            .Replace('4', 'a')
            .Replace('5', 's');

        if (ReservedSubstrings.Any(k =>
                compact.Contains(k, StringComparison.Ordinal) ||
                deLeeted.Contains(k, StringComparison.Ordinal)))
        {
            return true;
        }

        var tokens = NonLetterRegex().Split(lower);
        return tokens.Any(t => t.Length > 0 && ReservedTokens.Contains(t));
    }

    private static string OtpCacheKey(string purpose, string normalizedEmail) => $"otp:{purpose}:{normalizedEmail}";

    private bool CheckCooldown(string cacheKey, DateTime now, out int waitSeconds)
    {
        if (cache.TryGetValue<PendingOtpEntry>(cacheKey, out var existing) && existing is not null)
        {
            var elapsedSeconds = (now - existing.LastSentAt).TotalSeconds;
            if (elapsedSeconds < OtpResendCooldownSeconds)
            {
                waitSeconds = (int)Math.Ceiling(OtpResendCooldownSeconds - elapsedSeconds);
                return true;
            }
        }

        waitSeconds = 0;
        return false;
    }

    private (bool Valid, string? Error, int StatusCode) ValidateOtpEntry(
        string cacheKey, string normalizedEmail, string otp)
    {
        if (!cache.TryGetValue<PendingOtpEntry>(cacheKey, out var entry) || entry is null || entry.ExpiresAt <= DateTime.UtcNow)
        {
            cache.Remove(cacheKey);
            return (false, "Verification code expired or not requested. Please request a new code.", 400);
        }

        if (entry.FailedAttempts >= MaxOtpAttempts)
        {
            cache.Remove(cacheKey);
            return (false, "Too many incorrect attempts. Please request a new verification code.", 429);
        }

        var candidateHash = HashOtp(normalizedEmail, otp);
        if (!CryptographicOperations.FixedTimeEquals(candidateHash, entry.OtpHash))
        {
            var nextAttempts = entry.FailedAttempts + 1;
            if (nextAttempts >= MaxOtpAttempts)
            {
                cache.Remove(cacheKey);
                return (false, "Too many incorrect attempts. Please request a new verification code.", 429);
            }

            cache.Set(cacheKey, entry with { FailedAttempts = nextAttempts }, entry.ExpiresAt);
            var remaining = MaxOtpAttempts - nextAttempts;
            return (false, $"Invalid verification code. {remaining} {(remaining == 1 ? "attempt" : "attempts")} remaining.", 400);
        }

        return (true, null, 200);
    }

    private static bool IsValidEmail(string email)
    {
        if (string.IsNullOrWhiteSpace(email) || email.Length > 255)
            return false;

        if (!MailAddress.TryCreate(email, out var addr))
            return false;

        return string.Equals(addr.Address, email, StringComparison.OrdinalIgnoreCase)
               && addr.Host.Contains('.')
               && !addr.Host.StartsWith('.')
               && !addr.Host.EndsWith('.');
    }

    private static byte[] HashOtp(string normalizedEmail, string otp) =>
        SHA256.HashData(Encoding.UTF8.GetBytes($"{normalizedEmail}:{otp}"));

    public async Task<HandleCheckResponse> CheckHandleAsync(string handle)
    {
        var normalized = handle.Trim().TrimStart('@').ToLowerInvariant();
        if (!HandleRegex().IsMatch(normalized))
            return new HandleCheckResponse(false, normalized, "Use 3–20 lowercase letters, numbers, or underscores.");

        if (ContainsReservedKeyword(normalized))
            return new HandleCheckResponse(false, normalized, "This handle uses a reserved word and is unavailable.");

        var exists = await db.Users.AnyAsync(u => u.Handle == normalized);
        return new HandleCheckResponse(!exists, normalized);
    }

    public async Task<(SendOtpResponse? Data, string? Error, int StatusCode)> SendRegistrationOtpAsync(
        SendRegistrationOtpRequest req, CancellationToken ct = default)
    {
        var email = req.Email.Trim().ToLowerInvariant();
        var handle = req.Handle.Trim().TrimStart('@').ToLowerInvariant();

        if (!IsValidEmail(email))
            return (null, "Enter a valid email address.", 400);

        if (!HandleRegex().IsMatch(handle))
            return (null, "Handle must be 3–20 lowercase letters, numbers, or underscores.", 400);

        if (ContainsReservedKeyword(handle))
            return (null, "This handle uses a reserved word (such as admin or owner) and cannot be used.", 400);

        if (ContainsReservedKeyword(req.DisplayName))
            return (null, "Display name cannot contain reserved terms such as admin or owner.", 400);

        if (await db.Users.AnyAsync(u => u.Email == email, ct))
            return (null, "Email is already registered.", 409);

        if (await db.Users.AnyAsync(u => u.Handle == handle, ct))
            return (null, "Handle is already taken.", 409);

        var key = OtpCacheKey("register", email);
        var now = DateTime.UtcNow;

        if (CheckCooldown(key, now, out var waitSeconds))
            return (null, $"Please wait {waitSeconds}s before requesting a new code.", 429);

        var otp = RandomNumberGenerator.GetInt32(100_000, 1_000_000).ToString();

        try
        {
            await emailService.SendRegistrationOtpAsync(email, otp, OtpExpiryMinutes, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(ex, "Failed to send verification email to {Email}.", email);
            return (null, "Could not send verification email. Check your email address or SMTP settings.", 502);
        }

        var expiresAt = now.AddMinutes(OtpExpiryMinutes);
        var entry = new PendingOtpEntry(HashOtp(email, otp), expiresAt, now, 0);
        cache.Set(key, entry, expiresAt);

        return (
            new SendOtpResponse(
                $"Verification code sent to {email}.",
                OtpExpiryMinutes * 60,
                OtpResendCooldownSeconds),
            null,
            200);
    }

    public async Task<(AuthResponse? Data, string? Error, int StatusCode)> RegisterAsync(RegisterRequest req)
    {
        var email = req.Email.Trim().ToLowerInvariant();
        var handle = req.Handle.Trim().TrimStart('@').ToLowerInvariant();
        var otp = (req.Otp ?? string.Empty).Trim();

        if (!IsValidEmail(email))
            return (null, "Enter a valid email address.", 400);

        if (!HandleRegex().IsMatch(handle))
            return (null, "Handle must be 3–20 lowercase letters, numbers, or underscores.", 400);

        if (ContainsReservedKeyword(handle))
            return (null, "This handle uses a reserved word (such as admin or owner) and cannot be used.", 400);

        if (ContainsReservedKeyword(req.DisplayName))
            return (null, "Display name cannot contain reserved terms such as admin or owner.", 400);

        if (string.IsNullOrEmpty(req.Password) || req.Password.Length < 6)
            return (null, "Password must be at least 6 characters.", 400);

        if (otp.Length != 6 || !otp.All(char.IsAsciiDigit))
            return (null, "Enter the 6-digit verification code sent to your email.", 400);

        var key = OtpCacheKey("register", email);
        var (otpValid, otpError, otpStatus) = ValidateOtpEntry(key, email, otp);
        if (!otpValid)
            return (null, otpError, otpStatus);

        if (await db.Users.AnyAsync(u => u.Email == email))
            return (null, "Email is already registered.", 409);

        if (await db.Users.AnyAsync(u => u.Handle == handle))
            return (null, "Handle is already taken.", 409);

        var user = new User
        {
            Email = email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            Handle = handle,
            DisplayName = string.IsNullOrWhiteSpace(req.DisplayName) ? handle : req.DisplayName.Trim()
        };

        db.Users.Add(user);
        await db.SaveChangesAsync();

        // Invalidate OTP immediately after successful account creation
        cache.Remove(key);

        var token = tokenService.GenerateToken(user);
        var dto = new UserDto(user.Id, user.Email, user.Handle, user.DisplayName);
        return (new AuthResponse(token, dto), null, 200);
    }

    public async Task<(AuthResponse? Data, string? Error, int StatusCode)> LoginAsync(LoginRequest req)
    {
        var email = req.Email.Trim().ToLowerInvariant();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);

        // Return the same generic error for missing user or wrong password to prevent email enumeration
        if (user is null || !BCrypt.Net.BCrypt.Verify(req.Password, user.PasswordHash))
            return (null, "Invalid email or password.", 401);

        var token = tokenService.GenerateToken(user);
        var dto = new UserDto(user.Id, user.Email, user.Handle, user.DisplayName);
        return (new AuthResponse(token, dto), null, 200);
    }

    public async Task<(SendOtpResponse? Data, string? Error, int StatusCode)> SendPasswordResetOtpAsync(
        ForgotPasswordRequest req, CancellationToken ct = default)
    {
        var email = req.Email.Trim().ToLowerInvariant();
        if (!IsValidEmail(email))
            return (null, "Enter a valid email address.", 400);

        var key = OtpCacheKey("reset", email);
        var now = DateTime.UtcNow;

        if (CheckCooldown(key, now, out var waitSeconds))
            return (null, $"Please wait {waitSeconds}s before requesting a new code.", 429);

        var userExists = await db.Users.AnyAsync(u => u.Email == email, ct);
        if (userExists)
        {
            var otp = RandomNumberGenerator.GetInt32(100_000, 1_000_000).ToString();

            try
            {
                await emailService.SendPasswordResetOtpAsync(email, otp, OtpExpiryMinutes, ct);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Failed to send password reset email to {Email}.", email);
                return (null, "Could not send password reset email. Check SMTP settings and try again.", 502);
            }

            var expiresAt = now.AddMinutes(OtpExpiryMinutes);
            cache.Set(key, new PendingOtpEntry(HashOtp(email, otp), expiresAt, now, 0), expiresAt);
        }
        else
        {
            // Cache a random unmatchable hash so unknown-email requests mirror real cooldown & attempt timing
            var expiresAt = now.AddMinutes(OtpExpiryMinutes);
            cache.Set(key, new PendingOtpEntry(RandomNumberGenerator.GetBytes(32), expiresAt, now, 0), expiresAt);
        }

        // Generic response prevents email enumeration while giving legitimate users the OTP timer
        return (
            new SendOtpResponse(
                $"If an account exists for {email}, a 6-digit reset code has been sent.",
                OtpExpiryMinutes * 60,
                OtpResendCooldownSeconds),
            null,
            200);
    }

    public async Task<(string? Error, int StatusCode)> ResetPasswordAsync(
        ResetPasswordRequest req, CancellationToken ct = default)
    {
        var email = req.Email.Trim().ToLowerInvariant();
        var otp = (req.Otp ?? string.Empty).Trim();

        if (!IsValidEmail(email))
            return ("Enter a valid email address.", 400);

        if (otp.Length != 6 || !otp.All(char.IsAsciiDigit))
            return ("Enter the 6-digit verification code sent to your email.", 400);

        if (string.IsNullOrEmpty(req.NewPassword) || req.NewPassword.Length < 6)
            return ("New password must be at least 6 characters.", 400);

        var key = OtpCacheKey("reset", email);
        var (otpValid, otpError, otpStatus) = ValidateOtpEntry(key, email, otp);
        if (!otpValid)
            return (otpError, otpStatus);

        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email, ct);
        if (user is null)
        {
            cache.Remove(key);
            return ("Invalid or expired reset code.", 400);
        }

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.NewPassword);
        await db.SaveChangesAsync(ct);

        // Invalidate OTP immediately after password reset
        cache.Remove(key);
        return (null, 200);
    }

    public async Task<UserDto?> GetUserByIdAsync(Guid userId)
    {
        var user = await db.Users.FindAsync(userId);
        return user is null ? null : new UserDto(user.Id, user.Email, user.Handle, user.DisplayName);
    }
}
