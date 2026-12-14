// Imports the User entity so the interface can accept a User object as a parameter
using offdrop.Entities;

// Groups this interface under the Services/Interfaces folder namespace
namespace offdrop.Services.Interfaces;

// Contract defining JWT token generation logic (allows easy testing and swapping)
public interface ITokenService
{
    // Takes an authenticated User and returns a signed JWT string
    string GenerateToken(User user);
}