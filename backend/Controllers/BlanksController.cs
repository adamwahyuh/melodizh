using System.Security.Claims;
using Melodizh.Api.Data;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public record AnswerRequest(string? Answer);

public static class BlanksController
{
    public static async Task<IResult> Answer(int id, AnswerRequest req, AppDb db, ClaimsPrincipal user)
    {
        var blank = await db.Blanks.FindAsync(id);
        if (blank is null) return Results.NotFound();
        var given = req.Answer?.Trim() ?? "";
        if (given.Length is 0 or > 100) return Error("Jawaban tidak valid.");

        var correct = given.Equals(blank.Answer, StringComparison.OrdinalIgnoreCase);
        db.Attempts.Add(new Attempt { UserId = UserId(user), BlankId = id, GivenAnswer = given, IsCorrect = correct });
        await db.SaveChangesAsync();
        return Results.Ok(new { IsCorrect = correct, CorrectAnswer = blank.Answer, Tense = blank.Tense.ToString() });
    }
}
