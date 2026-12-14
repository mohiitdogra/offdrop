using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Options;
using offdrop.Options;
using offdrop.Services.Interfaces;

namespace offdrop.Services;

public class SmtpEmailService(
    IOptions<EmailOptions> emailOptions,
    IWebHostEnvironment env,
    ILogger<SmtpEmailService> logger) : IEmailService
{
    private readonly EmailOptions _opts = emailOptions.Value;

    public Task SendRegistrationOtpAsync(
        string toEmail, string otp, int expiresMinutes, CancellationToken ct = default) =>
        SendOtpEmailAsync(
            toEmail,
            otp,
            expiresMinutes,
            purpose: "Registration",
            subject: $"Your OffDrop verification code: {otp}",
            heading: "Verify your OffDrop email",
            introText: "Enter this verification code to finish creating your OffDrop account:",
            ct);

    public Task SendPasswordResetOtpAsync(
        string toEmail, string otp, int expiresMinutes, CancellationToken ct = default) =>
        SendOtpEmailAsync(
            toEmail,
            otp,
            expiresMinutes,
            purpose: "Password reset",
            subject: $"Your OffDrop password reset code: {otp}",
            heading: "Reset your OffDrop password",
            introText: "Enter this verification code to set a new password for your OffDrop account:",
            ct);

    private async Task SendOtpEmailAsync(
        string toEmail,
        string otp,
        int expiresMinutes,
        string purpose,
        string subject,
        string heading,
        string introText,
        CancellationToken ct)
    {
        var hasCredentials = !string.IsNullOrWhiteSpace(_opts.Username)
                             && !string.IsNullOrWhiteSpace(_opts.Password)
                             && !string.IsNullOrWhiteSpace(_opts.FromEmail);

        if (!hasCredentials)
        {
            if (env.IsDevelopment())
            {
                logger.LogWarning(
                    "SMTP credentials are not configured in Email options. [DEV] {Purpose} OTP for {Email}: {Otp} (expires in {Minutes} min)",
                    purpose, toEmail, otp, expiresMinutes);
                return;
            }

            throw new InvalidOperationException("Email service is not configured.");
        }

        using var message = new MailMessage
        {
            From = new MailAddress(_opts.FromEmail, _opts.FromName),
            Subject = subject,
            IsBodyHtml = true,
            Body = $"""
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 460px; margin: 0 auto; padding: 24px; color: #18181b;">
                  <h2 style="margin: 0 0 12px; font-size: 20px; color: #09090b;">{heading}</h2>
                  <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.5; color: #3f3f46;">
                    {introText}
                  </p>
                  <div style="background: #f4f4f5; border: 1px solid #e4e4e7; border-radius: 10px; padding: 16px; text-align: center; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #09090b;">
                    {otp}
                  </div>
                  <p style="margin: 20px 0 0; font-size: 12px; color: #71717a;">
                    This code expires in {expiresMinutes} minutes. If you didn't request this, you can safely ignore this email.
                  </p>
                </div>
                """
        };
        message.To.Add(new MailAddress(toEmail));

        using var client = new SmtpClient(_opts.SmtpHost, _opts.SmtpPort)
        {
            EnableSsl = _opts.EnableSsl,
            UseDefaultCredentials = false,
            Credentials = new NetworkCredential(_opts.Username, _opts.Password),
            DeliveryMethod = SmtpDeliveryMethod.Network,
            Timeout = 15_000
        };

        // SmtpClient.SendMailAsync does not take CancellationToken in .NET; WaitAsync respects request cancellation
        await client.SendMailAsync(message).WaitAsync(ct);
    }
}
