using Melodizh.Api.Data;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

public record ClassRequest(string? Name);

// Teacher only (see ApiRoutes).
public static class ClassesController
{
    public static async Task<IResult> List(AppDb db) =>
        Results.Ok(await db.Classrooms.OrderBy(c => c.Name)
            .Select(c => new { c.Id, c.Name, StudentCount = c.Students.Count }).ToListAsync());

    public static async Task<IResult> Create(ClassRequest req, AppDb db)
    {
        if (await ValidName(req, db, null) is { } error) return error;
        var c = new Classroom { Name = req.Name!.Trim() };
        db.Classrooms.Add(c);
        await db.SaveChangesAsync();
        return Results.Ok(new { c.Id, c.Name, StudentCount = 0 });
    }

    public static async Task<IResult> Rename(int id, ClassRequest req, AppDb db)
    {
        var c = await db.Classrooms.FindAsync(id);
        if (c is null) return Results.NotFound();
        if (await ValidName(req, db, id) is { } error) return error;
        c.Name = req.Name!.Trim();
        await db.SaveChangesAsync();
        return Results.Ok();
    }

    // Students in the class are kept (ClassroomId is set to null by the FK).
    public static async Task<IResult> Delete(int id, AppDb db)
    {
        var deleted = await db.Classrooms.Where(c => c.Id == id).ExecuteDeleteAsync();
        return deleted == 0 ? Results.NotFound() : Results.Ok();
    }

    static async Task<IResult?> ValidName(ClassRequest req, AppDb db, int? exceptId)
    {
        var name = req.Name?.Trim() ?? "";
        if (name.Length is < 1 or > 40) return Error("Nama kelas harus 1–40 karakter.");
        if (await db.Classrooms.AnyAsync(c => c.Name == name && c.Id != exceptId)) return Error("Kelas dengan nama itu sudah ada.");
        return null;
    }
}
