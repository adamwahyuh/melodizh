using System.Threading.RateLimiting;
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
    // Password guessing: at most 10 tries a minute per IP + username, on top of the global per-IP limit (Program.cs).
    // Per pair, not per IP, so a whole class logging in from the school's one IP never blocks itself.
    // Not per device fingerprint: the browser sends that, so a guesser could change it on every try.
    static readonly PartitionedRateLimiter<string> LoginLimiter = PartitionedRateLimiter.Create<string, string>(key =>
        RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));

    public static Task<IResult> Login(AuthRequest req, HttpContext http, SignInManager<AppUser> signIn, IOptionsMonitor<BearerTokenOptions> bearer) =>
        SignIn(req, http, signIn, bearer, teacher: false);

    public static Task<IResult> TeacherLogin(AuthRequest req, HttpContext http, SignInManager<AppUser> signIn, IOptionsMonitor<BearerTokenOptions> bearer) =>
        SignIn(req, http, signIn, bearer, teacher: true);

    static async Task<IResult> SignIn(AuthRequest req, HttpContext http, SignInManager<AppUser> signIn, IOptionsMonitor<BearerTokenOptions> bearer, bool teacher)
    {
        // lower-cased like Identity's own lookup, so "Budi" and "budi" share one counter
        var username = req.Username?.Trim() ?? "";
        using var lease = LoginLimiter.AttemptAcquire($"{http.Connection.RemoteIpAddress}|{username.ToLowerInvariant()}");
        if (!lease.IsAcquired)
        {
            var wait = lease.TryGetMetadata(MetadataName.RetryAfter, out var after) ? (int)Math.Ceiling(after.TotalSeconds) : 60;
            http.Response.Headers.RetryAfter = wait.ToString();
            return Error($"Terlalu banyak percobaan masuk. Tunggu {wait} detik, lalu coba lagi.", 429);
        }

        var users = signIn.UserManager;
        var user = await users.FindByNameAsync(username);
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
