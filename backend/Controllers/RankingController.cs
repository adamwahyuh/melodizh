using System.Security.Claims;
using Melodizh.Api.Data;
using Melodizh.Api.Dtos.Responses;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public static class RankingController
{
    // Class leaderboard by points, or by best streak with ?by=streak. Students only ever see their own class; teachers pick one with ?classId=.
    // Usernames are left out on purpose: classmates only need names, not half of each other's login.
    // Id is there so a row can link to that student's profile (ProfilesController).
    public static async Task<IResult> Class(int? classId, string? by, AppDb db, ClaimsPrincipal user)
    {
        var uid = UserId(user);
        var cid = IsTeacher(user) ? classId : await db.Users.Where(u => u.Id == uid).Select(u => u.ClassroomId).FirstOrDefaultAsync();
        if (cid is null) return Ok(new RankingResponse(null, []));
        var className = await db.Classrooms.Where(c => c.Id == cid).Select(c => c.Name).FirstOrDefaultAsync();
        if (className is null) return NotFound("Kelas tidak ditemukan.");

        var rows = await db.Users.Where(u => u.ClassroomId == cid)
            .Select(u => new Row(u.Id, u.FullName, u.Avatar, null, db.Attempts.Where(a => a.UserId == u.Id).Sum(a => a.Points), u.BestStreak))
            .ToListAsync();
        return Ok(new RankingResponse(className, Ranked(rows, uid, by)));
    }

    // Every student of every class (teachers left out). Same rules as the class board: no usernames.
    // shortcut: sends every student, fine for one school; page it (top N + my own row) if it grows to thousands.
    public static async Task<IResult> Global(string? by, AppDb db, ClaimsPrincipal user)
    {
        var uid = UserId(user);
        var teacherIds = db.UserRoles.Where(r => db.Roles.Any(x => x.Id == r.RoleId && x.Name == TeacherRole)).Select(r => r.UserId);
        var rows = await db.Users.Where(u => !teacherIds.Contains(u.Id))
            .Select(u => new Row(u.Id, u.FullName, u.Avatar, u.Classroom != null ? u.Classroom.Name : null,
                db.Attempts.Where(a => a.UserId == u.Id).Sum(a => a.Points), u.BestStreak))
            .ToListAsync();
        return Ok(new RankingResponse(null, Ranked(rows, uid, by)));
    }

    // Me and my friends, from any class.
    public static async Task<IResult> Friends(string? by, AppDb db, ClaimsPrincipal user)
    {
        var uid = UserId(user);
        var ids = FriendsController.FriendIds(db, uid);
        var rows = await db.Users.Where(u => u.Id == uid || ids.Contains(u.Id))
            .Select(u => new Row(u.Id, u.FullName, u.Avatar, u.Classroom != null ? u.Classroom.Name : null,
                db.Attempts.Where(a => a.UserId == u.Id).Sum(a => a.Points), u.BestStreak))
            .ToListAsync();
        return Ok(new RankingResponse(null, Ranked(rows, uid, by)));
    }

    record Row(string Id, string FullName, string? Avatar, string? ClassName, int Points, int BestStreak);

    // Highest first (points, or best streak when by == "streak"); equal scores share a rank: 1, 2, 2, 4
    static List<RankingRow> Ranked(List<Row> rows, string uid, string? by)
    {
        Func<Row, int> score = by == "streak" ? r => r.BestStreak : r => r.Points;
        var sorted = rows.OrderByDescending(score).ThenBy(r => r.FullName).ToList();
        return sorted.Select(r => new RankingRow(r.Id, sorted.FindIndex(x => score(x) == score(r)) + 1, r.FullName, r.Avatar, r.Points, r.BestStreak, r.Id == uid, r.ClassName)).ToList();
    }
}
