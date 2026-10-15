using System.Security.Claims;
using Melodizh.Api.Data;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public record AnswerRequest(string? Answer);

public static class BlanksController
{
    public const int PointsPerCorrect = 20;

    public static async Task<IResult> Answer(int id, AnswerRequest req, AppDb db, ClaimsPrincipal user)
    {
        var blank = await db.Blanks.FindAsync(id);
        if (blank is null) return Results.NotFound();
        var given = req.Answer?.Trim() ?? "";
        if (given.Length is 0 or > 100) return Error("Jawaban tidak valid.");

        var uid = UserId(user);
        var correct = given.Equals(blank.Answer, StringComparison.OrdinalIgnoreCase);
        var points = 0;
        if (correct)
        {
            var songId = await db.LyricLines.Where(l => l.Id == blank.LyricLineId).Select(l => l.SongId).FirstAsync();
            var finished = await db.SongCompletions.AnyAsync(c => c.UserId == uid && c.SongId == songId);
            // only the first correct answer per blank pays, so restarting a song can't farm points
            var alreadyPaid = await db.Attempts.AnyAsync(a => a.UserId == uid && a.BlankId == id && a.Points > 0);
            if (!finished && !alreadyPaid) points = PointsPerCorrect;
        }
        db.Attempts.Add(new Attempt { UserId = uid, BlankId = id, GivenAnswer = given, IsCorrect = correct, Points = points });
        await db.SaveChangesAsync();
        return Results.Ok(new { IsCorrect = correct, CorrectAnswer = blank.Answer, Tense = blank.Tense.ToString(), Points = points });
    }
}
