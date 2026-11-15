using Melodizh.Api.Config;
using Melodizh.Api.Controllers;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Melodizh.Api.Data;

public static class Startup
{
    record TeacherSeed(string Username, string Password, string? FullName);

    // Migrate (the Init migration adds Kelas 1-12), import the songs, and seed the teacher accounts from appsettings "Teachers".
    // Existing teachers keep their password (only the full name is synced); missing ones are created.
    public static async Task InitDatabase(this WebApplication app)
    {
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDb>();
        await db.Database.MigrateAsync();
        var songsDir = SongImporter.SongsDir(app.Environment, app.Services.GetRequiredService<AppConfig>());
        // a fresh SONGS_DIR (e.g. a server volume) starts with the songs that ship with the app; teacher-added ones stay
        var bundled = Path.Combine(app.Environment.ContentRootPath, "Data", "songs");
        if (Path.GetFullPath(songsDir) != Path.GetFullPath(bundled))
        {
            Directory.CreateDirectory(songsDir);
            foreach (var f in Directory.GetFiles(bundled, "*.json"))
                if (!File.Exists(Path.Combine(songsDir, Path.GetFileName(f)))) File.Copy(f, Path.Combine(songsDir, Path.GetFileName(f)));
        }
        await SongImporter.ImportAll(db, songsDir);

        var roles = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        if (!await roles.RoleExistsAsync(Http.TeacherRole)) Check(await roles.CreateAsync(new IdentityRole(Http.TeacherRole)));

        var users = scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>();
        var seeds = app.Configuration.GetSection("Teachers").Get<TeacherSeed[]>() ?? [];
        if (seeds.Length == 0) throw new InvalidOperationException("No \"Teachers\" in appsettings: nobody could create student accounts");
        foreach (var t in seeds)
        {
            var user = await users.FindByNameAsync(t.Username);
            var fullName = t.FullName ?? t.Username;
            if (user is null)
            {
                user = new AppUser { UserName = t.Username, FullName = fullName };
                Check(await users.CreateAsync(user, t.Password));
            }
            else if (user.FullName != fullName)
            {
                user.FullName = fullName;
                Check(await users.UpdateAsync(user));
            }
            if (!await users.IsInRoleAsync(user, Http.TeacherRole)) Check(await users.AddToRoleAsync(user, Http.TeacherRole));
        }
    }

    static void Check(IdentityResult r)
    {
        if (!r.Succeeded) throw new InvalidOperationException("Teacher seed failed: " + r.Errors.First().Description);
    }
}
