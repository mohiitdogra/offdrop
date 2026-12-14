using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using offdrop.DTOs.Auth;
using offdrop.Services.Interfaces;

namespace offdrop.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController(IAuthService authService) : ControllerBase
{
    [HttpGet("check-handle/{handle}")]
    public async Task<IActionResult> CheckHandle(string handle)
    {
        var result = await authService.CheckHandleAsync(handle);
        return result.Message is not null ? BadRequest(result) : Ok(result);
    }

    [HttpPost("send-otp")]
    public async Task<IActionResult> SendOtp([FromBody] SendRegistrationOtpRequest req, CancellationToken ct)
    {
        var (data, error, statusCode) = await authService.SendRegistrationOtpAsync(req, ct);
        return error is not null ? StatusCode(statusCode, new { message = error }) : Ok(data);
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest req)
    {
        var (data, error, statusCode) = await authService.RegisterAsync(req);
        return error is not null ? StatusCode(statusCode, new { message = error }) : Ok(data);
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest req)
    {
        var (data, error, statusCode) = await authService.LoginAsync(req);
        return error is not null ? StatusCode(statusCode, new { message = error }) : Ok(data);
    }

    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest req, CancellationToken ct)
    {
        var (data, error, statusCode) = await authService.SendPasswordResetOtpAsync(req, ct);
        return error is not null ? StatusCode(statusCode, new { message = error }) : Ok(data);
    }

    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest req, CancellationToken ct)
    {
        var (error, statusCode) = await authService.ResetPasswordAsync(req, ct);
        return error is not null
            ? StatusCode(statusCode, new { message = error })
            : Ok(new { message = "Password updated successfully. You can now sign in." });
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        // Extracts the user ID stored in the JWT's NameIdentifier claim during token generation
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var user = await authService.GetUserByIdAsync(userId);
        return user is null ? NotFound() : Ok(user);
    }
}