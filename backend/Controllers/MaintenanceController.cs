using Melodizh.Api.Data;
using Melodizh.Api.Dtos.Responses;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

// Teacher only (see ApiRoutes): find and repair data the app should have kept consistent.
public static class MaintenanceController
{
    // Songs a student answered every blank of (any session, right or wrong) without a SongCompletion:
    // the same rule SongsController.Complete accepts. Deleted songs are skipped (Songs query filter).
    static async Task<List<StuckCompletion>> FindStuck(AppDb db)
    {
        var blanksPerSong = await db.Songs.Select(s => new { s.Id, s.Title, Blanks = s.Lines.Count(l => l.Blank != null) })
            .Where(s => s.Blanks > 0).ToDictionaryAsync(s => s.Id);
        var answered = await db.Attempts
            .GroupBy(a => new { a.UserId, a.Blank.Line.SongId })
            .Select(g => new { g.Key.UserId, g.Key.SongId, Answered = g.Select(a => a.BlankId).Distinct().Count(), Last = g.Max(a => a.CreatedAt) })
            .Where(x => !db.SongCompletions.Any(c => c.UserId == x.UserId && c.SongId == x.SongId))
            .ToListAsync();
        var stuck = answered.Where(x => blanksPerSong.TryGetValue(x.SongId, out var s) && x.Answered >= s.Blanks).ToList();
        var ids = stuck.Select(x => x.UserId).Distinct().ToList();
        var users = await db.Users.Where(u => ids.Contains(u.Id))
            .Select(u => new { u.Id, u.FullName, ClassName = u.Classroom != null ? u.Classroom.Name : null }).ToDictionaryAsync(u => u.Id);
        return stuck
            .Select(x => new StuckCompletion(x.UserId, users[x.UserId].FullName, users[x.UserId].ClassName, x.SongId, blanksPerSong[x.SongId].Title, blanksPerSong[x.SongId].Blanks, x.Last))
            .OrderBy(x => x.FullName).ThenBy(x => x.SongTitle).ToList();
    }

    public static async Task<IResult> Completions(AppDb db) => Ok(await FindStuck(db));

    // Marks them finished, dated at the student's last answer. From then on the song pays no more points, as usual.
    public static async Task<IResult> FixCompletions(AppDb db)
    {
        var stuck = await FindStuck(db);
        db.SongCompletions.AddRange(stuck.Select(x => new SongCompletion { UserId = x.UserId, SongId = x.SongId, CompletedAt = x.LastAnswerAt }));
        await db.SaveChangesAsync();
        return Ok(new FixedCompletions(stuck.Count), stuck.Count == 0 ? "Tidak ada yang perlu diperbaiki." : $"{stuck.Count} lagu ditandai tamat.");
    }
}
