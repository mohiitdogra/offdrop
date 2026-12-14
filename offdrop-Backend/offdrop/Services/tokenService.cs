// Imports classes for creating and serializing JWT tokens
using System.IdentityModel.Tokens.Jwt;
// Imports Claim and ClaimTypes for embedding user data inside the token
using System.Security.Claims;
// Imports Encoding to convert the secret key string into bytes
using System.Text;
// Imports SymmetricSecurityKey and SigningCredentials for signing the token
using Microsoft.IdentityModel.Tokens;
// Imports the User entity
using offdrop.Entities;
// Imports the ITokenService interface
using offdrop.Services.Interfaces;

// Groups this service under the Services folder namespace
namespace offdrop.Services;

// Implements ITokenService; injects IConfiguration to read Jwt settings from appsettings.json
public class TokenService(IConfiguration config) : ITokenService
{
    // Generates and returns a signed JWT string for the given user
    public string GenerateToken(User user)
    {
        // Reads the secret key from config and converts it into a cryptographic security key
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(config["Jwt:Key"]!));

        // Defines the signing credentials using the key and the HMAC-SHA256 algorithm
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        // Creates the list of claims (user identity info) embedded inside the token payload
        var claims = new[]
        {
            // Stores the user's unique GUID as the standard NameIdentifier claim
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            // Stores the user's email address
            new Claim(ClaimTypes.Email, user.Email),
            // Stores the user's unique handle as a custom claim
            new Claim("handle", user.Handle)
        };

        // Builds the JWT object with issuer, audience, claims, 7-day expiration, and signature
        var token = new JwtSecurityToken(
            issuer: config["Jwt:Issuer"],          // Who issued the token (OffDropApi)
            audience: config["Jwt:Audience"],      // Who the token is intended for (OffDropClient)
            claims: claims,                        // User claims defined above
            expires: DateTime.UtcNow.AddDays(7),   // Token expires 7 days from creation
            signingCredentials: creds              // Signature used to verify the token wasn't tampered with
        );

        // Serializes the JWT object into a compact string format and returns it
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}