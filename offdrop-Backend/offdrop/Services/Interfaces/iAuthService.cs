using offdrop.DTOs.Auth;

namespace offdrop.Services.Interfaces;

public interface IAuthService
{
    Task<HandleCheckResponse> CheckHandleAsync(string handle);

    // Validates email/handle availability and dispatches a 5-minute OTP via email
    Task<(SendOtpResponse? Data, string? Error, int StatusCode)> SendRegistrationOtpAsync(
        SendRegistrationOtpRequest req, CancellationToken ct = default);

    // Returns a tuple so the controller can map business errors to HTTP status codes without throwing exceptions
    Task<(AuthResponse? Data, string? Error, int StatusCode)> RegisterAsync(RegisterRequest req);
    Task<(AuthResponse? Data, string? Error, int StatusCode)> LoginAsync(LoginRequest req);

    Task<(SendOtpResponse? Data, string? Error, int StatusCode)> SendPasswordResetOtpAsync(
        ForgotPasswordRequest req, CancellationToken ct = default);

    Task<(string? Error, int StatusCode)> ResetPasswordAsync(
        ResetPasswordRequest req, CancellationToken ct = default);

    Task<UserDto?> GetUserByIdAsync(Guid userId);
}