using System.Security.Claims;
using Melodizh.Api.Data;
using Microsoft.AspNetCore.Authentication.BearerToken;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddDbContext<AppDb>(o => o.UseSqlite(builder.Configuration.GetConnectionString("Db")));
builder.Services.AddIdentityApiEndpoints<IdentityUser>(o =>
    {
        // kids' accounts: simple passwords (internal app)
        o.Password.RequireDigit = false;
        o.Password.RequireUppercase = false;
        o.Password.RequireLowercase = false;
        o.Password.RequireNonAlphanumeric = false;
        o.Password.RequiredLength = 4;
    })
    .AddEntityFrameworkStores<AppDb>();
builder.Services.Configure<BearerTokenOptions>(IdentityConstants.BearerScheme,
    o => o.BearerTokenExpiration = TimeSpan.FromDays(30)); // kids shouldn't be logged out mid-week

// The teacher account is created at startup, so nobody can claim the name by registering it.
var teacherName = builder.Configuration["Teacher:Username"] ?? throw new InvalidOperationException("Teacher:Username missing in appsettings");
bool IsTeacher(ClaimsPrincipal u) => string.Equals(u.Identity?.Name, teacherName, StringComparison.OrdinalIgnoreCase);
builder.Services.AddAuthorizationBuilder().AddPolicy("Teacher", p => p.RequireAssertion(ctx => IsTeacher(ctx.User)));

var app = builder.Build();
var songsDir = Path.Combine(app.Environment.ContentRootPath, "Data", "songs");

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDb>();
    await db.Database.MigrateAsync();
    await SongImporter.ImportAll(db, songsDir);

    var users = scope.ServiceProvider.GetRequiredService<UserManager<IdentityUser>>();
    if (await users.FindByNameAsync(teacherName) is null)
    {
        var created = await users.CreateAsync(new IdentityUser(teacherName), app.Configuration["Teacher:Password"] ?? "");
        if (!created.Succeeded) throw new InvalidOperationException("Cannot create teacher: " + created.Errors.First().Description);
    }
}

if (app.Environment.IsDevelopment()) app.MapOpenApi();

// ---- auth (username + password; kids don't have email) ----
var auth = app.MapGroup("/api/auth");

auth.MapPost("/register", async (AuthRequest req, UserManager<IdentityUser> users) =>
{
    var username = req.Username?.Trim() ?? "";
    if (username.Length is < 3 or > 20)
        return Error("Nama pengguna harus 3–20 karakter.");
    var result = await users.CreateAsync(new IdentityUser(username), req.Password ?? "");
    if (result.Succeeded) return Results.Ok();
    return Error(result.Errors.First().Code switch
    {
        "DuplicateUserName" => "Nama pengguna sudah dipakai, coba yang lain.",
        "InvalidUserName" => "Nama pengguna hanya boleh huruf, angka, titik, - atau _.",
        "PasswordTooShort" => "Password minimal 4 karakter.",
        _ => result.Errors.First().Description
    });
});

auth.MapPost("/login", async (AuthRequest req, SignInManager<IdentityUser> signIn) =>
{
    signIn.AuthenticationScheme = IdentityConstants.BearerScheme;
    var result = await signIn.PasswordSignInAsync(req.Username?.Trim() ?? "", req.Password ?? "", false, lockoutOnFailure: false);
    // on success the bearer handler has already written { accessToken, ... } to the response
    return result.Succeeded ? Results.Empty : Error("Nama pengguna atau password salah.", 401);
});

// ---- app ----
var api = app.MapGroup("/api").RequireAuthorization();
string UserId(ClaimsPrincipal u) => u.FindFirstValue(ClaimTypes.NameIdentifier)!;

api.MapGet("/me", (ClaimsPrincipal user) => new
{
    Username = user.Identity!.Name,
    IsTeacher = IsTeacher(user)
});

api.MapGet("/songs", async (AppDb db, ClaimsPrincipal user) =>
{
    var uid = UserId(user);
    // three flat queries: SQLite can't translate the nested per-song subqueries
    var songs = await db.Songs.OrderBy(s => s.Title).Select(s => new { s.Id, s.Title, s.Artist, s.YoutubeId }).ToListAsync();
    var blanks = await db.Blanks.Select(b => new { b.Line.SongId, b.Tense }).ToListAsync();
    var solved = await db.Attempts.Where(a => a.UserId == uid && a.IsCorrect)
        .Select(a => new { a.Blank.Line.SongId, a.BlankId }).Distinct().ToListAsync();
    return songs.Select(s => new
    {
        s.Id, s.Title, s.Artist, s.YoutubeId,
        Tenses = blanks.Where(b => b.SongId == s.Id).Select(b => b.Tense.ToString()).Distinct(),
        TotalBlanks = blanks.Count(b => b.SongId == s.Id),
        CorrectBlanks = solved.Count(x => x.SongId == s.Id)
    });
});

// Never send the answer to the client (not even inside the lyric text); answers are checked server-side.
api.MapGet("/songs/{id:int}", async (int id, AppDb db) =>
{
    var song = await db.Songs.Include(s => s.Lines).ThenInclude(l => l.Blank).AsNoTracking().FirstOrDefaultAsync(s => s.Id == id);
    if (song is null) return Results.NotFound();
    return Results.Ok(new
    {
        song.Id, song.Title, song.Artist, song.YoutubeId,
        Lines = song.Lines.OrderBy(l => l.Order).Select(l => new
        {
            l.Id, l.StartTimeMs,
            Text = l.Blank is null ? l.Text : SongImporter.MaskWord(l.Text, l.Blank.WordIndex),
            Blank = l.Blank is null ? null : new { l.Blank.Id, l.Blank.WordIndex, l.Blank.TimeMs, Tense = l.Blank.Tense.ToString(), l.Blank.Options }
        })
    });
});

api.MapPost("/blanks/{id:int}/answer", async (int id, AnswerRequest req, AppDb db, ClaimsPrincipal user) =>
{
    var blank = await db.Blanks.FindAsync(id);
    if (blank is null) return Results.NotFound();
    var given = req.Answer?.Trim() ?? "";
    if (given.Length is 0 or > 100) return Error("Jawaban tidak valid.");

    var correct = given.Equals(blank.Answer, StringComparison.OrdinalIgnoreCase);
    db.Attempts.Add(new Attempt { UserId = UserId(user), BlankId = id, GivenAnswer = given, IsCorrect = correct });
    await db.SaveChangesAsync();
    return Results.Ok(new { IsCorrect = correct, CorrectAnswer = blank.Answer, Tense = blank.Tense.ToString() });
});

api.MapGet("/me/progress", async (AppDb db, ClaimsPrincipal user) =>
{
    var uid = UserId(user);
    var rows = await db.Attempts.Where(a => a.UserId == uid)
        .GroupBy(a => a.Blank.Tense)
        .Select(g => new { Tense = g.Key, Total = g.Count(), Correct = g.Count(a => a.IsCorrect) })
        .ToListAsync();
    return rows.Select(r => new { Tense = r.Tense.ToString(), r.Total, r.Correct });
});

// Teacher sync tool: saves line start times back to the song's JSON file, then re-imports it.
api.MapPut("/songs/{id:int}/timings", async (int id, TimingsRequest req, AppDb db) =>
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

    var path = Path.Combine(songsDir, song.Slug + ".json");
    await SongImporter.WriteTimings(path, t, w);
    try { await SongImporter.Import(db, path); }
    catch (InvalidDataException e) { return Error(e.Message); }
    return Results.Ok();
}).RequireAuthorization("Teacher");

app.Run();

static IResult Error(string message, int status = 400) => Results.Json(new { error = message }, statusCode: status);

record AuthRequest(string? Username, string? Password);
record AnswerRequest(string? Answer);
record TimingsRequest(int[]? TimesMs, int?[]? WordTimesMs);
