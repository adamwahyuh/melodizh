using System.Security.Claims;
using Melodizh.Api.Data;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public record TimingsRequest(int[]? TimesMs, int?[]? WordTimesMs);

public static class SongsController
{
    public static async Task<IResult> List(AppDb db, ClaimsPrincipal user) => Results.Ok(await SongsFor(db, UserId(user)));

    // Every song with one user's progress on it (also shown on that user's profile).
    internal static async Task<object> SongsFor(AppDb db, string uid)
    {
        // flat queries: SQLite can't translate the nested per-song subqueries
        var songs = await db.Songs.OrderBy(s => s.Title).Select(s => new { s.Id, s.Title, s.Artist, s.YoutubeId, s.Category }).ToListAsync();
        var blanks = await db.Blanks.Select(b => new { b.Line.SongId, b.Tense }).ToListAsync();
        var solved = await db.Attempts.Where(a => a.UserId == uid && a.IsCorrect)
            .Select(a => new { a.Blank.Line.SongId, a.BlankId }).Distinct().ToListAsync();
        var answered = await db.Attempts.Where(a => a.UserId == uid)
            .Select(a => new { a.Blank.Line.SongId, a.BlankId }).Distinct().ToListAsync();
        var points = await db.Attempts.Where(a => a.UserId == uid && a.Points > 0)
            .GroupBy(a => a.Blank.Line.SongId).Select(g => new { SongId = g.Key, Sum = g.Sum(a => a.Points) })
            .ToDictionaryAsync(x => x.SongId, x => x.Sum);
        var completed = (await db.SongCompletions.Where(c => c.UserId == uid).Select(c => c.SongId).ToListAsync()).ToHashSet();
        return songs.Select(s => new
        {
            s.Id, s.Title, s.Artist, s.YoutubeId, s.Category,
            Tenses = blanks.Where(b => b.SongId == s.Id).Select(b => b.Tense.ToString()).Distinct(),
            TotalBlanks = blanks.Count(b => b.SongId == s.Id),
            CorrectBlanks = solved.Count(x => x.SongId == s.Id),
            AnsweredBlanks = answered.Count(x => x.SongId == s.Id),
            Points = points.GetValueOrDefault(s.Id),
            Completed = completed.Contains(s.Id)
        }).ToList();
    }

    // Never send the answer to the client (not even inside the lyric text); answers are checked server-side.
    public static async Task<IResult> Get(int id, AppDb db, ClaimsPrincipal user)
    {
        var uid = UserId(user);
        var song = await db.Songs.Include(s => s.Lines).ThenInclude(l => l.Blank).AsNoTracking().FirstOrDefaultAsync(s => s.Id == id);
        if (song is null) return Results.NotFound();
        return Results.Ok(new
        {
            song.Id, song.Title, song.Artist, song.YoutubeId,
            Completed = await db.SongCompletions.AnyAsync(c => c.UserId == uid && c.SongId == id),
            Lines = song.Lines.OrderBy(l => l.Order).Select(l => new
            {
                l.Id, l.StartTimeMs,
                Text = l.Blank is null ? l.Text : SongImporter.MaskWord(l.Text, l.Blank.WordIndex),
                Blank = l.Blank is null ? null : new { l.Blank.Id, l.Blank.WordIndex, l.Blank.TimeMs, Tense = l.Blank.Tense.ToString(), l.Blank.Options }
            })
        });
    }

    // The player calls this when the video ends. From then on the song pays no more points.
    // Needs every blank answered at least once, so seeking straight to the end doesn't count as finishing.
    public static async Task<IResult> Complete(int id, AppDb db, ClaimsPrincipal user)
    {
        var uid = UserId(user);
        if (!await db.Songs.AnyAsync(s => s.Id == id)) return Results.NotFound();
        if (await db.Blanks.AnyAsync(b => b.Line.SongId == id && !db.Attempts.Any(a => a.UserId == uid && a.BlankId == b.Id)))
            return Error("Masih ada soal yang belum dijawab.");
        if (!await db.SongCompletions.AnyAsync(c => c.UserId == uid && c.SongId == id))
        {
            db.SongCompletions.Add(new SongCompletion { UserId = uid, SongId = id });
            await db.SaveChangesAsync();
        }
        return Results.Ok();
    }

    // Teacher sync tool: saves line/word times back to the song's JSON file, then re-imports it.
    public static async Task<IResult> SaveTimings(int id, TimingsRequest req, AppDb db, IWebHostEnvironment env)
    {
        var song = await db.Songs.Include(s => s.Lines).ThenInclude(l => l.Blank).FirstOrDefaultAsync(s => s.Id == id);
        if (song is null) return Results.NotFound();
        var lines = song.Lines.OrderBy(l => l.Order).ToList();
        var t = req.TimesMs ?? [];
        var w = req.WordTimesMs ?? new int?[t.Length];
        if (t.Length != lines.Count || w.Length != lines.Count) return Error($"Harus ada {lines.Count} waktu, bukan {t.Length}.");
        if (t.Where((ms, i) => ms < 0 || (i > 0 && ms < t[i - 1])).Any()) return Error("Waktu baris harus berurutan naik.");
        for (var i = 0; i < lines.Count; i++)
        {
            if (lines[i].Blank is null || w[i] is not { } at) continue;
            var next = i + 1 < t.Length ? t[i + 1] : int.MaxValue;
            if (at < t[i] || at >= next) return Error($"Waktu kata soal di baris {i + 1} harus di antara awal baris itu dan baris berikutnya.");
        }

        var path = Path.Combine(SongImporter.SongsDir(env.ContentRootPath), song.Slug + ".json");
        await SongImporter.WriteTimings(path, t, w);
        try { await SongImporter.Import(db, path); }
        catch (InvalidDataException e) { return Error(e.Message); }
        return Results.Ok();
    }
}
