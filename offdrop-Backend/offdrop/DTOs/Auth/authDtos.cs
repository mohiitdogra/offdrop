// Groups these Data Transfer Objects under the Auth subfolder
namespace offdrop.DTOs.Auth;

// Payload sent by the frontend to request an email verification OTP before account creation
public record SendRegistrationOtpRequest(
    string Email,               // Email address to verify
    string Handle,              // Desired handle (checked before sending email)
    string? DisplayName = null  // Optional display name to pre-validate before sending OTP
);

// Response returned after dispatching the verification OTP
public record SendOtpResponse(
    string Message,
    int ExpiresInSeconds,
    int ResendCooldownSeconds
);

// Payload sent by the frontend when a new user registers an account
public record RegisterRequest(
    string Email,       // User's email address
    string Password,    // Plain-text password (hashed on the server before saving)
    string Handle,      // Desired unique handle for receiving files
    string DisplayName, // Name displayed to other users
    string Otp          // 6-digit email verification code
);

// Payload sent by the frontend when an existing user logs in
public record LoginRequest(
    string Email,       // Registered email address
    string Password     // Password to verify against the stored hash
);

// Payload sent by the frontend to request a password reset OTP
public record ForgotPasswordRequest(
    string Email        // Account email address
);

// Payload sent by the frontend to verify reset OTP and set a new password
public record ResetPasswordRequest(
    string Email,       // Account email address
    string Otp,         // 6-digit password reset code
    string NewPassword  // New plain-text password (min 6 chars)
);

// Safe user profile object returned to the frontend (excludes PasswordHash)
public record UserDto(
    Guid Id,            // User's unique ID
    string Email,       // User's email
    string Handle,      // User's unique handle
    string DisplayName  // User's display name
);

// Response returned after a successful login or registration
public record AuthResponse(
    string Token,       // Signed JWT access token for authenticating future requests
    UserDto User        // The logged-in user's safe profile details
);

// Response returned when checking if a handle is available during sign-up
public record HandleCheckResponse(
    bool Available,             // True if the handle is free to claim, false if taken/invalid
    string Handle,              // The normalized (lowercase/trimmed) handle that was checked
    string? Message = null      // Optional validation error message if the format is invalid
);