namespace offdrop.Services.Interfaces;

public interface IEmailService
{
    Task SendRegistrationOtpAsync(string toEmail, string otp, int expiresMinutes, CancellationToken ct = default);
    Task SendPasswordResetOtpAsync(string toEmail, string otp, int expiresMinutes, CancellationToken ct = default);
}
