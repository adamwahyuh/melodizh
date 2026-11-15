using System.Security.Claims;
using Melodizh.Api.Data;
using Melodizh.Api.Dtos.Requests;
using Melodizh.Api.Dtos.Responses;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public static class BlanksController
{
    public const int StreakStep = 5; // 1st correct in a row = 5, 2nd = 10, 3rd = 15 ... (across songs); a wrong answer starts again at 5

    public static async Task<IResult> Answer(int id, AnswerRequest req, AppDb db, ClaimsPrincipal user)
    {
        var blank = await db.Blanks.FindAsync(id);
        // the Songs query filter hides deleted songs, so their blanks can't be answered any more
        if (blank is null || !await db.Songs.AnyAsync(s => s.Lines.Any(l => l.Id == blank.LyricLineId))) return NotFound("Soal tidak ditemukan.");
        var given = req.Answer?.Trim() ?? "";
        if (given.Length is 0 or > 100) return Error("Jawaban tidak valid.");

        var uid = UserId(user);
        var me = await db.Users.FindAsync(uid);
        if (me is null) return Unauthorized();
        var correct = given.Equals(blank.Answer, StringComparison.OrdinalIgnoreCase);
        // the streak runs on across songs; only a wrong answer resets it
        me.CurrentStreak = correct ? me.CurrentStreak + 1 : 0;
        me.BestStreak = Math.Max(me.BestStreak, me.CurrentStreak);
        var points = 0;
        if (correct)
        {
            var songId = await db.LyricLines.Where(l => l.Id == blank.LyricLineId).Select(l => l.SongId).FirstAsync();
            var finished = await db.SongCompletions.AnyAsync(c => c.UserId == uid && c.SongId == songId);
            // only the first correct answer per blank pays, so restarting a song can't farm points
            var alreadyPaid = await db.Attempts.AnyAsync(a => a.UserId == uid && a.BlankId == id && a.Points > 0);
            if (!finished && !alreadyPaid) points = StreakStep * me.CurrentStreak;
        }
        db.Attempts.Add(new Attempt { UserId = uid, BlankId = id, GivenAnswer = given, IsCorrect = correct, Points = points });
        await db.SaveChangesAsync();
        return Ok(new AnswerResponse(correct, blank.Answer, blank.Tense.ToString(), points, me.CurrentStreak, me.BestStreak));
    }
}
