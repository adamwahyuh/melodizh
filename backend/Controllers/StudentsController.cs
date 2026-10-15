using Melodizh.Api.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public record CreateStudentRequest(string? Username, string? FullName, string? Password, int? ClassId);
public record UpdateStudentRequest(string? FullName, int? ClassId, string? Password); // Password null/empty = keep

// Teacher only (see ApiRoutes). Kids can't register themselves, so this is the only way to create a student.
public static class StudentsController
{
    public static async Task<IResult> List(AppDb db)
    {
        var teacherIds = db.UserRoles.Where(r => db.Roles.Any(x => x.Id == r.RoleId && x.Name == TeacherRole)).Select(r => r.UserId);
        var students = await db.Users.Where(u => !teacherIds.Contains(u.Id)).OrderBy(u => u.FullName)
            .Select(u => new { u.Id, u.UserName, u.FullName, u.Avatar, ClassId = u.ClassroomId }).ToListAsync();
        // distinct correct blanks per student, same measure as the kids' own XP
        var solved = await db.Attempts.Where(a => a.IsCorrect).Select(a => new { a.UserId, a.BlankId }).Distinct()
            .GroupBy(a => a.UserId).Select(g => new { UserId = g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.UserId, x => x.Count);
        return Results.Ok(students.Select(s => new { s.Id, Username = s.UserName, s.FullName, s.Avatar, s.ClassId, Solved = solved.GetValueOrDefault(s.Id) }));
    }

    public static async Task<IResult> Create(CreateStudentRequest req, UserManager<AppUser> users, AppDb db)
    {
        var username = req.Username?.Trim() ?? "";
        if (username.Length is < 3 or > 20) return Error("Username harus 3–20 karakter.");
        if (await CheckFields(req.FullName, req.ClassId, db) is { } error) return error;
        var student = new AppUser { UserName = username, FullName = req.FullName!.Trim(), ClassroomId = req.ClassId };
        var result = await users.CreateAsync(student, req.Password ?? "");
        if (!result.Succeeded) return Error(Describe(result));
        return Results.Ok(new { student.Id });
    }

    public static async Task<IResult> Update(string id, UpdateStudentRequest req, UserManager<AppUser> users, AppDb db)
    {
        var student = await FindStudent(id, users);
        if (student is null) return Results.NotFound();
        if (await CheckFields(req.FullName, req.ClassId, db) is { } error) return error;
        if (!string.IsNullOrEmpty(req.Password))
        {
            // reset token instead of remove+add, so an invalid new password can't leave the kid without one
            var reset = await users.ResetPasswordAsync(student, await users.GeneratePasswordResetTokenAsync(student), req.Password);
            if (!reset.Succeeded) return Error(Describe(reset));
        }
        student.FullName = req.FullName!.Trim();
        student.ClassroomId = req.ClassId;
        var result = await users.UpdateAsync(student);
        return result.Succeeded ? Results.Ok() : Error(Describe(result));
    }

    // Also deletes the student's attempts (FK cascade).
    public static async Task<IResult> Delete(string id, UserManager<AppUser> users)
    {
        var student = await FindStudent(id, users);
        if (student is null) return Results.NotFound();
        var result = await users.DeleteAsync(student);
        return result.Succeeded ? Results.Ok() : Error(Describe(result));
    }

    // Never lets these endpoints touch a teacher account.
    static async Task<AppUser?> FindStudent(string id, UserManager<AppUser> users) =>
        await users.FindByIdAsync(id) is { } u && !await users.IsInRoleAsync(u, TeacherRole) ? u : null;

    static async Task<IResult?> CheckFields(string? fullName, int? classId, AppDb db)
    {
        if ((fullName?.Trim().Length ?? 0) is < 1 or > 60) return Error("Nama lengkap harus 1–60 karakter.");
        if (classId is { } c && !await db.Classrooms.AnyAsync(x => x.Id == c)) return Error("Kelas tidak ditemukan.");
        return null;
    }

    internal static string Describe(IdentityResult r) => r.Errors.First().Code switch
    {
        "PasswordMismatch" => "Password lama salah.",
        "DuplicateUserName" => "Username sudah dipakai, coba yang lain.",
        "InvalidUserName" => "Username hanya boleh huruf, angka, titik, - atau _ (tanpa spasi).",
        "PasswordTooShort" => "Password minimal 4 karakter.",
        _ => r.Errors.First().Description
    };
}
