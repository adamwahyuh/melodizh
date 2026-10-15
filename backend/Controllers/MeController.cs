using System.Security.Claims;
using Melodizh.Api.Data;
using Melodizh.Api.Dtos.Requests;
using Melodizh.Api.Dtos.Responses;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public static class MeController
{
    public static async Task<IResult> Me(ClaimsPrincipal user, AppDb db)
    {
        var uid = UserId(user);
        var me = await db.Users.Where(u => u.Id == uid)
            .Select(u => new { u.UserName, u.FullName, u.Avatar, u.Mood, u.ProfileSetUp, u.CurrentStreak, u.BestStreak, ClassName = u.Classroom != null ? u.Classroom.Name : null })
            .FirstOrDefaultAsync();
        if (me is null) return Unauthorized(); // account was deleted while the token is still valid
        var points = await db.Attempts.Where(a => a.UserId == uid).SumAsync(a => a.Points);
        var requests = await db.Friendships.CountAsync(f => f.AddresseeId == uid && !f.Accepted);
        return Ok(new MeResponse(me.UserName, me.FullName, me.Avatar, me.Mood, me.ProfileSetUp, me.ClassName, IsTeacher(user), points, me.CurrentStreak, me.BestStreak, requests));
    }

    public static async Task<IResult> Progress(AppDb db, ClaimsPrincipal user) => Ok(await ProgressFor(db, UserId(user)));

    // Correct/total answers per tense for one user (also shown on that user's profile).
    internal static async Task<List<TenseProgress>> ProgressFor(AppDb db, string uid)
    {
        var rows = await db.Attempts.Where(a => a.UserId == uid)
            .GroupBy(a => a.Blank.Tense)
            .Select(g => new { Tense = g.Key, Total = g.Count(), Correct = g.Count(a => a.IsCorrect) })
            .ToListAsync();
        return rows.Select(r => new TenseProgress(r.Tense.ToString(), r.Total, r.Correct)).ToList();
    }

    // must match MOODS in frontend/src/moods.js
    static readonly string[] Moods = ["happy", "sad", "excited", "angry", "bored", "love"];

    public static string AvatarDir(IWebHostEnvironment env) => Path.Combine(env.ContentRootPath, "Data", "avatars");

    // Every image in Data/avatars; dropping a file there makes it pickable right away.
    // (Program.cs creates the folder at startup)
    public static IResult Avatars(IWebHostEnvironment env) => Ok(
        Directory.GetFiles(AvatarDir(env)).Select(Path.GetFileName)
            .Where(f => Path.GetExtension(f)!.ToLowerInvariant() is ".png" or ".jpg" or ".jpeg" or ".webp" or ".gif" or ".svg")
            .Order().ToList());

    // Anyone edits their own display name, avatar (null = remove) and mood (null = none).
    public static async Task<IResult> UpdateProfile(UpdateProfileRequest req, ClaimsPrincipal user, UserManager<AppUser> users, IWebHostEnvironment env)
    {
        var me = await users.GetUserAsync(user);
        if (me is null) return Unauthorized();
        var name = req.FullName?.Trim() ?? "";
        if (name.Length is < 1 or > 60) return Error("Nama harus 1–60 karakter.");
        // GetFileName check stops "../" paths; the file must still be in the folder
        if (req.Avatar is { } a && (Path.GetFileName(a) != a || !File.Exists(Path.Combine(AvatarDir(env), a)))) return Error("Foto profil tidak ditemukan.");
        if (req.Mood is { } m && !Moods.Contains(m)) return Error("Mood tidak dikenal.");
        me.FullName = name;
        me.Avatar = req.Avatar;
        me.Mood = req.Mood;
        me.ProfileSetUp = true;
        var result = await users.UpdateAsync(me);
        return result.Succeeded ? Ok("Profil disimpan.") : Error(StudentsController.Describe(result));
    }

    // Students and teachers change their own password; needs the current one.
    public static async Task<IResult> ChangePassword(ChangePasswordRequest req, ClaimsPrincipal user, UserManager<AppUser> users)
    {
        var me = await users.GetUserAsync(user);
        if (me is null) return Unauthorized();
        var result = await users.ChangePasswordAsync(me, req.CurrentPassword ?? "", req.NewPassword ?? "");
        return result.Succeeded ? Ok("Password diganti.") : Error(StudentsController.Describe(result));
    }
}
