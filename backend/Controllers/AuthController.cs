using Melodizh.Api.Data;
using Melodizh.Api.Dtos.Requests;
using Melodizh.Api.Dtos.Responses;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.BearerToken;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

// No self-registration: student accounts are created by a teacher (StudentsController).
public static class AuthController
{
    public static Task<IResult> Login(AuthRequest req, SignInManager<AppUser> signIn, IOptionsMonitor<BearerTokenOptions> bearer) =>
        SignIn(req, signIn, bearer, teacher: false);

    public static Task<IResult> TeacherLogin(AuthRequest req, SignInManager<AppUser> signIn, IOptionsMonitor<BearerTokenOptions> bearer) =>
        SignIn(req, signIn, bearer, teacher: true);

    static async Task<IResult> SignIn(AuthRequest req, SignInManager<AppUser> signIn, IOptionsMonitor<BearerTokenOptions> bearer, bool teacher)
    {
        var users = signIn.UserManager;
        var user = await users.FindByNameAsync(req.Username?.Trim() ?? "");
        // the wrong login page gets the same answer as a wrong password, so it doesn't tell anyone which accounts are teachers
        if (user is null || !await users.CheckPasswordAsync(user, req.Password ?? "") || await users.IsInRoleAsync(user, TeacherRole) != teacher)
            return Error("Nama pengguna atau password salah.", 401);

        // Same token the bearer handler would write on SignInAsync, issued here so it fits the ApiResponse shape.
        var o = bearer.Get(IdentityConstants.BearerScheme);
        var principal = await signIn.CreateUserPrincipalAsync(user);
        var props = new AuthenticationProperties { ExpiresUtc = DateTimeOffset.UtcNow + o.BearerTokenExpiration };
        var token = o.BearerTokenProtector.Protect(new AuthenticationTicket(principal, props, IdentityConstants.BearerScheme));
        return Ok(new TokenResponse("Bearer", token, (long)o.BearerTokenExpiration.TotalSeconds), "Berhasil masuk.");
    }
}
