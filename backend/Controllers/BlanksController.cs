using System.Security.Claims;
using Melodizh.Api.Data;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public record AnswerRequest(string? Answer);

public static class BlanksController
{
    public const int StreakStep = 5; // 1st correct in a row = 5, 2nd = 10, 3rd = 15 ...; a wrong answer starts again at 5

    public static async Task<IResult> Answer(int id, AnswerRequest req, AppDb db, ClaimsPrincipal user)
    {
        var blank = await db.Blanks.FindAsync(id);
        if (blank is null) return Results.NotFound();
        var given = req.Answer?.Trim() ?? "";
        if (given.Length is 0 or > 100) return Error("Jawaban tidak valid.");

        var uid = UserId(user);
        var correct = given.Equals(blank.Answer, StringComparison.OrdinalIgnoreCase);
        var line = await db.LyricLines.Where(l => l.Id == blank.LyricLineId).Select(l => new { l.SongId, l.Order }).FirstAsync();
        var streak = 0; // correct answers in a row, this one included
        var points = 0;
        if (correct)
        {
            var history = await db.Attempts.Where(a => a.UserId == uid && a.Blank.Line.SongId == line.SongId)
                .OrderByDescending(a => a.Id).Select(a => new { a.Blank.Line.Order, a.IsCorrect }).Take(200).ToListAsync();
            streak = StreakBefore(line.Order, history.Select(h => (h.Order, h.IsCorrect))) + 1;
            var finished = await db.SongCompletions.AnyAsync(c => c.UserId == uid && c.SongId == line.SongId);
            // only the first correct answer per blank pays, so restarting a song can't farm points
            var alreadyPaid = await db.Attempts.AnyAsync(a => a.UserId == uid && a.BlankId == id && a.Points > 0);
            if (!finished && !alreadyPaid) points = StreakStep * streak;
        }
        db.Attempts.Add(new Attempt { UserId = uid, BlankId = id, GivenAnswer = given, IsCorrect = correct, Points = points });
        await db.SaveChangesAsync();
        return Results.Ok(new { IsCorrect = correct, CorrectAnswer = blank.Answer, Tense = blank.Tense.ToString(), Points = points, Streak = streak });
    }

    // Correct answers in a row just before a blank at line `order`, from this song's attempts (newest first).
    // A play-through asks blanks in line order, so an attempt at the same or a later line means the song was
    // restarted (or reopened): the streak starts again, like the player's own counter.
    internal static int StreakBefore(int order, IEnumerable<(int Order, bool IsCorrect)> newestFirst)
    {
        var n = 0;
        foreach (var (o, ok) in newestFirst)
        {
            if (!ok || o >= order) break;
            n++;
            order = o;
        }
        return n;
    }
}
