using System.Security.Claims;
using Melodizh.Api.Config;
using Melodizh.Api.Data;
using Melodizh.Api.Dtos.Requests;
using Melodizh.Api.Dtos.Responses;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public static class SongsController
{
    public static async Task<IResult> List(AppDb db, ClaimsPrincipal user) => Ok(await SongsFor(db, UserId(user)));

    // Every song with one user's progress on it (also shown on that user's profile).
    internal static async Task<List<SongSummary>> SongsFor(AppDb db, string uid)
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
        // every attempt, oldest first, for the "right on the first try" badges
        var history = (await db.Attempts.Where(a => a.UserId == uid).OrderBy(a => a.Id)
                .Select(a => new { a.Blank.Line.SongId, a.BlankId, a.IsCorrect }).ToListAsync())
            .GroupBy(a => a.SongId).ToDictionary(g => g.Key, g => g.ToList());
        return songs.Select(s => new SongSummary(
            s.Id, s.Title, s.Artist, s.YoutubeId, s.Category,
            blanks.Where(b => b.SongId == s.Id).Select(b => b.Tense.ToString()).Distinct().ToList(),
            blanks.Count(b => b.SongId == s.Id),
            solved.Count(x => x.SongId == s.Id),
            answered.Count(x => x.SongId == s.Id),
            points.GetValueOrDefault(s.Id),
            completed.Contains(s.Id),
            history.GetValueOrDefault(s.Id)?.GroupBy(a => a.BlankId).Count(g => g.First().IsCorrect) ?? 0)).ToList();
    }

    // Never send the answer to the client (not even inside the lyric text); answers are checked server-side.
    public static async Task<IResult> Get(int id, AppDb db, ClaimsPrincipal user)
    {
        var uid = UserId(user);
        var song = await db.Songs.Include(s => s.Lines).ThenInclude(l => l.Blank).AsNoTracking().FirstOrDefaultAsync(s => s.Id == id);
        if (song is null) return NotFound("Lagu tidak ditemukan.");
        return Ok(new SongDetail(
            song.Id, song.Title, song.Artist, song.YoutubeId,
            await db.SongCompletions.AnyAsync(c => c.UserId == uid && c.SongId == id),
            await db.Users.Where(u => u.Id == uid).Select(u => u.CurrentStreak).FirstOrDefaultAsync(),
            song.Lines.OrderBy(l => l.Order).Select(l => new LineResponse(
                l.Id, l.StartTimeMs,
                l.Blank is null ? l.Text : SongImporter.MaskWord(l.Text, l.Blank.WordIndex),
                l.Blank is null ? null : new BlankResponse(l.Blank.Id, l.Blank.WordIndex, l.Blank.TimeMs, l.Blank.Tense.ToString(), l.Blank.Options)
            )).ToList()));
    }

    // The player calls this when the video ends. From then on the song pays no more points.
    // Needs every blank answered at least once, so seeking straight to the end doesn't count as finishing.
    public static async Task<IResult> Complete(int id, AppDb db, ClaimsPrincipal user)
    {
        var uid = UserId(user);
        if (!await db.Songs.AnyAsync(s => s.Id == id)) return NotFound("Lagu tidak ditemukan.");
        if (await db.Blanks.AnyAsync(b => b.Line.SongId == id && !db.Attempts.Any(a => a.UserId == uid && a.BlankId == b.Id)))
            return Error("Masih ada soal yang belum dijawab.");
        if (!await db.SongCompletions.AnyAsync(c => c.UserId == uid && c.SongId == id))
        {
            db.SongCompletions.Add(new SongCompletion { UserId = uid, SongId = id });
            await db.SaveChangesAsync();
        }
        return Ok("Lagu selesai.");
    }

    // Teacher sync tool: saves line/word times back to the song's JSON file, then re-imports it.
    public static async Task<IResult> SaveTimings(int id, TimingsRequest req, AppDb db, IWebHostEnvironment env, AppConfig config)
    {
        var song = await db.Songs.Include(s => s.Lines).ThenInclude(l => l.Blank).FirstOrDefaultAsync(s => s.Id == id);
        if (song is null) return NotFound("Lagu tidak ditemukan.");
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

        var path = Path.Combine(SongImporter.SongsDir(env, config), song.Slug + ".json");
        await SongImporter.WriteTimings(path, t, w);
        try { await SongImporter.Import(db, path); }
        catch (InvalidDataException e) { return Error(e.Message); }
        return Ok("Waktu disimpan.");
    }

    // Teacher adds a song from just title/artist/YouTube link: lyrics and blanks are generated from the video's
    // captions (SongGenerator), written to SONGS_DIR/<slug>.json like a hand-made song, then imported.
    public static async Task<IResult> Create(CreateSongRequest req, AppDb db, IWebHostEnvironment env, AppConfig config)
    {
        var title = req.Title?.Trim() ?? "";
        var artist = req.Artist?.Trim() ?? "";
        if (title == "" || artist == "") return Error("Judul dan penyanyi wajib diisi.");
        if (SongGenerator.YoutubeId(req.YoutubeId ?? "") is not { } youtubeId) return Error("Link atau ID video YouTube tidak dikenali.");
        var slug = SongGenerator.Slug(title);
        if (slug == "") return Error("Judul harus mengandung huruf atau angka.");
        var path = Path.Combine(SongImporter.SongsDir(env, config), slug + ".json");
        if (File.Exists(path) || await TitleTaken(db, slug)) return Error("Sudah ada lagu dengan judul itu.", 409);
        if (await db.Songs.IgnoreQueryFilters().FirstOrDefaultAsync(s => s.YoutubeId == youtubeId) is { } same)
            return Error(same.DeletedAt is null ? "Video ini sudah dipakai lagu lain." : $"Video ini dipakai lagu \"{same.Title}\" yang sudah dihapus.", 409);

        var song = await SongGenerator.Generate(title, artist, youtubeId, req.Category?.Trim());
        var blanks = song.Lines.Count(l => l.Blank is not null);
        if (blanks == 0) return Error("Tidak ada kata kerja di lirik video ini yang bisa dijadikan soal.");
        await SongImporter.Write(path, song);
        try { await SongImporter.Import(db, path); }
        catch (InvalidDataException e) { File.Delete(path); return Error(e.Message); }
        var id = await db.Songs.Where(s => s.Slug == slug).Select(s => s.Id).FirstAsync();
        return Ok(new CreatedSongResponse(id, song.Lines.Count, blanks), "Lagu ditambahkan.");
    }

    // Deleted songs count too, and a song keeps its slug (file name) after a rename, so compare titles as slugs as well.
    static async Task<bool> TitleTaken(AppDb db, string slug, int exceptId = 0) =>
        (await db.Songs.IgnoreQueryFilters().Where(s => s.Id != exceptId).Select(s => new { s.Slug, s.Title }).ToListAsync())
        .Any(s => s.Slug == slug || SongGenerator.Slug(s.Title) == slug);

    // Teacher edits title, artist and category. Written to the JSON file (the source of truth), then re-imported.
    public static async Task<IResult> Update(int id, UpdateSongRequest req, AppDb db, IWebHostEnvironment env, AppConfig config)
    {
        var title = req.Title?.Trim() ?? "";
        var artist = req.Artist?.Trim() ?? "";
        var category = req.Category?.Trim();
        if (title == "" || artist == "") return Error("Judul dan penyanyi wajib diisi.");
        if (title.Length > 100 || artist.Length > 100 || category?.Length > 100) return Error("Judul, penyanyi, atau kategori terlalu panjang.");
        var song = await db.Songs.FirstOrDefaultAsync(s => s.Id == id);
        if (song is null) return NotFound("Lagu tidak ditemukan.");
        var slug = SongGenerator.Slug(title);
        if (slug == "") return Error("Judul harus mengandung huruf atau angka.");
        if (await TitleTaken(db, slug, id)) return Error("Sudah ada lagu dengan judul itu.", 409);

        var path = Path.Combine(SongImporter.SongsDir(env, config), song.Slug + ".json");
        await SongImporter.WriteDetails(path, title, artist, category);
        try { await SongImporter.Import(db, path); }
        catch (InvalidDataException e) { return Error(e.Message); }
        return Ok("Lagu disimpan.");
    }

    // Soft delete: the song disappears for everyone, but its file, lines and the kids' attempts (and points) stay.
    public static async Task<IResult> Delete(int id, AppDb db)
    {
        var song = await db.Songs.FirstOrDefaultAsync(s => s.Id == id);
        if (song is null) return NotFound("Lagu tidak ditemukan.");
        song.DeletedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok("Lagu dihapus.");
    }
}
