using System.Security.Claims;
using Melodizh.Api.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public record ChangePasswordRequest(string? CurrentPassword, string? NewPassword);

public static class MeController
{
    public static async Task<IResult> Me(ClaimsPrincipal user, AppDb db)
    {
        var uid = UserId(user);
        var me = await db.Users.Where(u => u.Id == uid)
            .Select(u => new { u.UserName, u.FullName, ClassName = u.Classroom != null ? u.Classroom.Name : null })
            .FirstOrDefaultAsync();
        if (me is null) return Results.Unauthorized(); // account was deleted while the token is still valid
        var points = await db.Attempts.Where(a => a.UserId == uid).SumAsync(a => a.Points);
        return Results.Ok(new { Username = me.UserName, me.FullName, me.ClassName, IsTeacher = IsTeacher(user), Points = points });
    }

    public static async Task<IResult> Progress(AppDb db, ClaimsPrincipal user) => Results.Ok(await ProgressFor(db, UserId(user)));

    // Correct/total answers per tense for one user (also shown on that user's profile).
    internal static async Task<object> ProgressFor(AppDb db, string uid)
    {
        var rows = await db.Attempts.Where(a => a.UserId == uid)
            .GroupBy(a => a.Blank.Tense)
            .Select(g => new { Tense = g.Key, Total = g.Count(), Correct = g.Count(a => a.IsCorrect) })
            .ToListAsync();
        return rows.Select(r => new { Tense = r.Tense.ToString(), r.Total, r.Correct }).ToList();
    }

    // Students and teachers change their own password; needs the current one.
    public static async Task<IResult> ChangePassword(ChangePasswordRequest req, ClaimsPrincipal user, UserManager<AppUser> users)
    {
        var me = await users.GetUserAsync(user);
        if (me is null) return Results.Unauthorized();
        var result = await users.ChangePasswordAsync(me, req.CurrentPassword ?? "", req.NewPassword ?? "");
        return result.Succeeded ? Results.Ok() : Error(StudentsController.Describe(result));
    }
}
