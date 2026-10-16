using System.Security.Claims;
using Melodizh.Api.Data;
using Melodizh.Api.Dtos.Responses;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public static class ProfilesController
{
    // A profile page: your own ("me") or any student's; teachers see anyone's.
    // Students can't open a teacher's profile (a 404, same as a missing id).
    // The username (half of a login) is only shown to its owner and to teachers. The birth date is never on a profile.
    public static async Task<IResult> Get(string id, AppDb db, ClaimsPrincipal user)
    {
        var uid = UserId(user);
        if (id == "me") id = uid;
        var p = await db.Users.Where(u => u.Id == id)
            .Select(u => new { u.Uid, u.UserName, u.FullName, u.Avatar, u.Mood, u.Gender, u.School, u.ClassroomId, u.CurrentStreak, u.BestStreak, ClassName = u.Classroom != null ? u.Classroom.Name : null })
            .FirstOrDefaultAsync();
        if (p is null) return id == uid ? Unauthorized() : NotFound("Profil tidak ditemukan.");

        var isMe = id == uid;
        var viewerIsTeacher = IsTeacher(user);
        var isTeacher = await db.UserRoles.AnyAsync(r => r.UserId == id && db.Roles.Any(x => x.Id == r.RoleId && x.Name == TeacherRole));
        if (isTeacher && !isMe && !viewerIsTeacher) return NotFound("Profil tidak ditemukan.");

        var points = await db.Attempts.Where(a => a.UserId == id).SumAsync(a => a.Points);
        // class rank as on the leaderboard: equal points share a rank
        var classPoints = p.ClassroomId is null ? [] : await db.Users.Where(u => u.ClassroomId == p.ClassroomId)
            .Select(u => db.Attempts.Where(a => a.UserId == u.Id).Sum(a => a.Points)).ToListAsync();

        return Ok(new ProfileResponse(
            id, p.Uid, isMe || viewerIsTeacher ? p.UserName : null, p.FullName, p.Avatar, p.Mood, p.ClassName,
            p.Gender, p.School,
            isTeacher, isMe, points, p.CurrentStreak, p.BestStreak,
            p.ClassroomId is null ? null : classPoints.Count(x => x > points) + 1,
            classPoints.Count,
            isTeacher ? null : await SongsController.SongsFor(db, id),
            isTeacher ? null : await MeController.ProgressFor(db, id),
            // only between two students
            isMe || viewerIsTeacher || isTeacher ? null : await FriendsController.Status(db, uid, id)));
    }
}
