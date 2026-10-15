using System.Security.Claims;
using Melodizh.Api.Data;
using Melodizh.Api.Dtos.Responses;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public static class RankingController
{
    // Class leaderboard by points. Students only ever see their own class; teachers pick one with ?classId=.
    // Usernames are left out on purpose: classmates only need names, not half of each other's login.
    // Id is there so a row can link to that student's profile (ProfilesController).
    public static async Task<IResult> Class(int? classId, AppDb db, ClaimsPrincipal user)
    {
        var uid = UserId(user);
        var cid = IsTeacher(user) ? classId : await db.Users.Where(u => u.Id == uid).Select(u => u.ClassroomId).FirstOrDefaultAsync();
        if (cid is null) return Ok(new RankingResponse(null, []));
        var className = await db.Classrooms.Where(c => c.Id == cid).Select(c => c.Name).FirstOrDefaultAsync();
        if (className is null) return NotFound("Kelas tidak ditemukan.");

        var rows = (await db.Users.Where(u => u.ClassroomId == cid)
                .Select(u => new { u.Id, u.FullName, u.Avatar, Points = db.Attempts.Where(a => a.UserId == u.Id).Sum(a => a.Points) })
                .ToListAsync())
            .OrderByDescending(r => r.Points).ThenBy(r => r.FullName).ToList();
        // equal points share a rank: 1, 2, 2, 4
        return Ok(new RankingResponse(className,
            rows.Select(r => new RankingRow(r.Id, rows.FindIndex(x => x.Points == r.Points) + 1, r.FullName, r.Avatar, r.Points, r.Id == uid)).ToList()));
    }
}
