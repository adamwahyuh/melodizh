using System.Security.Claims;
using Melodizh.Api.Data;
using Melodizh.Api.Dtos.Responses;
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
        if (p is null) return id == uid ? Unauthorized() : NotFound("Profil tidak ditemukan.");

        var isMe = id == uid;
        var viewerIsTeacher = IsTeacher(user);
        if (!isMe && !viewerIsTeacher)
        {
            var myClass = await db.Users.Where(u => u.Id == uid).Select(u => u.ClassroomId).FirstOrDefaultAsync();
            if (myClass is null || myClass != p.ClassroomId) return NotFound("Profil tidak ditemukan.");
        }
        var isTeacher = await db.UserRoles.AnyAsync(r => r.UserId == id && db.Roles.Any(x => x.Id == r.RoleId && x.Name == TeacherRole));

        var points = await db.Attempts.Where(a => a.UserId == id).SumAsync(a => a.Points);
        // class rank as on the leaderboard: equal points share a rank
        var classPoints = p.ClassroomId is null ? [] : await db.Users.Where(u => u.ClassroomId == p.ClassroomId)
            .Select(u => db.Attempts.Where(a => a.UserId == u.Id).Sum(a => a.Points)).ToListAsync();

        return Ok(new ProfileResponse(
            id, isMe || viewerIsTeacher ? p.UserName : null, p.FullName, p.Avatar, p.Mood, p.ClassName,
            isTeacher, isMe, points,
            p.ClassroomId is null ? null : classPoints.Count(x => x > points) + 1,
            classPoints.Count,
            isTeacher ? null : await SongsController.SongsFor(db, id),
            isTeacher ? null : await MeController.ProgressFor(db, id)));
    }
}
