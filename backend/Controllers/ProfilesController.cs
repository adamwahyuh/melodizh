using System.Security.Claims;
using Melodizh.Api.Data;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public static class ProfilesController
{
    // A profile page: your own ("me"), a classmate's, or for teachers anyone's.
    // Students only reach their own class, like the leaderboard; anyone else is a 404 so ids can't be probed.
    // The username (half of a login) is only shown to its owner and to teachers.
    public static async Task<IResult> Get(string id, AppDb db, ClaimsPrincipal user)
    {
        var uid = UserId(user);
        if (id == "me") id = uid;
        var p = await db.Users.Where(u => u.Id == id)
            .Select(u => new { u.UserName, u.FullName, u.Avatar, u.Mood, u.ClassroomId, ClassName = u.Classroom != null ? u.Classroom.Name : null })
            .FirstOrDefaultAsync();
        if (p is null) return id == uid ? Results.Unauthorized() : Results.NotFound();

        var isMe = id == uid;
        var viewerIsTeacher = IsTeacher(user);
        if (!isMe && !viewerIsTeacher)
        {
            var myClass = await db.Users.Where(u => u.Id == uid).Select(u => u.ClassroomId).FirstOrDefaultAsync();
            if (myClass is null || myClass != p.ClassroomId) return Results.NotFound();
        }
        var isTeacher = await db.UserRoles.AnyAsync(r => r.UserId == id && db.Roles.Any(x => x.Id == r.RoleId && x.Name == TeacherRole));

        var points = await db.Attempts.Where(a => a.UserId == id).SumAsync(a => a.Points);
        // class rank as on the leaderboard: equal points share a rank
        var classPoints = p.ClassroomId is null ? [] : await db.Users.Where(u => u.ClassroomId == p.ClassroomId)
            .Select(u => db.Attempts.Where(a => a.UserId == u.Id).Sum(a => a.Points)).ToListAsync();

        return Results.Ok(new
        {
            Id = id,
            Username = isMe || viewerIsTeacher ? p.UserName : null,
            p.FullName, p.Avatar, p.Mood, p.ClassName, IsTeacher = isTeacher, IsMe = isMe, Points = points,
            Rank = p.ClassroomId is null ? (int?)null : classPoints.Count(x => x > points) + 1,
            ClassSize = classPoints.Count,
            Songs = isTeacher ? null : await SongsController.SongsFor(db, id),
            Tenses = isTeacher ? null : await MeController.ProgressFor(db, id),
        });
    }
}
