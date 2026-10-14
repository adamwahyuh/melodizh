using Melodizh.Api.Data;
using Microsoft.AspNetCore.Identity;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public record AuthRequest(string? Username, string? Password);

// No self-registration: student accounts are created by a teacher (StudentsController).
public static class AuthController
{
    public static Task<IResult> Login(AuthRequest req, SignInManager<AppUser> signIn) => SignIn(req, signIn, teacher: false);

    public static Task<IResult> TeacherLogin(AuthRequest req, SignInManager<AppUser> signIn) => SignIn(req, signIn, teacher: true);

    static async Task<IResult> SignIn(AuthRequest req, SignInManager<AppUser> signIn, bool teacher)
    {
        var users = signIn.UserManager;
        var user = await users.FindByNameAsync(req.Username?.Trim() ?? "");
        if (user is null || !await users.CheckPasswordAsync(user, req.Password ?? ""))
            return Error("Nama pengguna atau password salah.", 401);
        // only after the password checked out, so this can't be used to probe which usernames are teachers
        if (await users.IsInRoleAsync(user, TeacherRole) != teacher)
            return Error(teacher ? "Ini akun murid. Silakan masuk lewat halaman murid." : "Ini akun guru. Silakan masuk lewat halaman guru.", 403);

        signIn.AuthenticationScheme = IdentityConstants.BearerScheme;
        await signIn.SignInAsync(user, isPersistent: false);
        // the bearer handler has already written { accessToken, ... } to the response
        return Results.Empty;
    }
}
