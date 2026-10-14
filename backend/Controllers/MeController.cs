using System.Security.Claims;
using Melodizh.Api.Data;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public static class MeController
{
    public static async Task<IResult> Me(ClaimsPrincipal user, AppDb db)
    {
        var uid = UserId(user);
        var me = await db.Users.Where(u => u.Id == uid)
            .Select(u => new { u.UserName, u.FullName, ClassName = u.Classroom != null ? u.Classroom.Name : null })
            .FirstOrDefaultAsync();
        if (me is null) return Results.Unauthorized(); // account was deleted while the token is still valid
        return Results.Ok(new { Username = me.UserName, me.FullName, me.ClassName, IsTeacher = IsTeacher(user) });
    }

    public static async Task<IResult> Progress(AppDb db, ClaimsPrincipal user)
    {
        var uid = UserId(user);
        var rows = await db.Attempts.Where(a => a.UserId == uid)
            .GroupBy(a => a.Blank.Tense)
            .Select(g => new { Tense = g.Key, Total = g.Count(), Correct = g.Count(a => a.IsCorrect) })
            .ToListAsync();
        return Results.Ok(rows.Select(r => new { Tense = r.Tense.ToString(), r.Total, r.Correct }));
    }
}
