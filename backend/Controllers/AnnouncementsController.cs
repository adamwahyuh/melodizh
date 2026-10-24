using System.Security.Claims;
using Melodizh.Api.Data;
using Melodizh.Api.Dtos.Requests;
using Melodizh.Api.Dtos.Responses;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

// Teachers post to every class or to chosen classes; students see the ones for their class, and each visit is recorded.
public static class AnnouncementsController
{
    public static async Task<IResult> List(AppDb db, ClaimsPrincipal user, bool peek = false) // peek: the dashboard preview, not counted as seen
    {
        var uid = UserId(user);
        if (IsTeacher(user))
        {
            var students = FriendsController.Students(db);
            var all = await db.Announcements.OrderByDescending(a => a.CreatedAt)
                .Select(a => new
                {
                    a.Id, a.Title, a.Body, Author = a.Author.FullName, a.CreatedAt, Classes = a.Classrooms.OrderBy(c => c.Name).Select(c => c.Name).ToList(),
                    Seen = db.AnnouncementViews.Count(v => v.AnnouncementId == a.Id),
                    Target = students.Count(u => a.AllClasses || a.Classrooms.Any(c => c.Id == u.ClassroomId)),
                })
                .ToListAsync();
            return Ok(all.Select(a => new AnnouncementItem(a.Id, a.Title, a.Body, a.Author, Utc(a.CreatedAt), a.Classes, null, a.Seen, a.Target)).ToList());
        }

        var classId = await db.Users.Where(u => u.Id == uid).Select(u => u.ClassroomId).FirstOrDefaultAsync();
        var mine = await Visible(db, classId).OrderByDescending(a => a.CreatedAt)
            .Select(a => new
            {
                a.Id, a.Title, a.Body, Author = a.Author.FullName, a.CreatedAt, Classes = a.Classrooms.OrderBy(c => c.Name).Select(c => c.Name).ToList(),
                Seen = db.AnnouncementViews.Any(v => v.AnnouncementId == a.Id && v.UserId == uid),
            })
            .ToListAsync();
        // the page shows every announcement in full, so loading it counts as seeing them all; upsert so a second visit only moves LastSeenAt
        var now = DateTime.UtcNow;
        if (!peek)
            foreach (var a in mine)
                await db.Database.ExecuteSqlInterpolatedAsync(
                    $"INSERT INTO AnnouncementViews (AnnouncementId, UserId, LastSeenAt) VALUES ({a.Id}, {uid}, {now}) ON CONFLICT (AnnouncementId, UserId) DO UPDATE SET LastSeenAt = excluded.LastSeenAt");
        return Ok(mine.Select(a => new AnnouncementItem(a.Id, a.Title, a.Body, a.Author, Utc(a.CreatedAt), a.Classes, !a.Seen, null, null)).ToList());
    }

    public static async Task<IResult> Create(AnnouncementRequest req, AppDb db, ClaimsPrincipal user)
    {
        var title = req.Title?.Trim() ?? "";
        var body = req.Body?.Trim() ?? "";
        if (title.Length is < 1 or > 100) return Error("Judul harus 1–100 karakter.");
        if (body.Length is < 1 or > 2000) return Error("Isi pengumuman harus 1–2000 karakter.");
        var ids = (req.ClassIds ?? []).Distinct().ToList();
        var classes = await db.Classrooms.Where(c => ids.Contains(c.Id)).ToListAsync();
        if (classes.Count != ids.Count) return Error("Kelas tidak ditemukan.");
        db.Announcements.Add(new Announcement { Title = title, Body = body, AuthorId = UserId(user), AllClasses = ids.Count == 0, Classrooms = classes });
        await db.SaveChangesAsync();
        return Ok("Pengumuman dikirim.");
    }

    // Its views and class links go with it (FK cascade).
    public static async Task<IResult> Delete(int id, AppDb db)
    {
        var deleted = await db.Announcements.Where(a => a.Id == id).ExecuteDeleteAsync();
        return deleted == 0 ? NotFound("Pengumuman tidak ditemukan.") : Ok("Pengumuman dihapus.");
    }

    // Seen first (latest on top), then the students who haven't opened it yet.
    public static async Task<IResult> Views(int id, AppDb db)
    {
        var a = await db.Announcements.Where(x => x.Id == id)
            .Select(x => new { x.AllClasses, Ids = x.Classrooms.Select(c => (int?)c.Id).ToList() }).FirstOrDefaultAsync();
        if (a is null) return NotFound("Pengumuman tidak ditemukan.");
        var rows = await FriendsController.Students(db)
            .Where(u => a.AllClasses || a.Ids.Contains(u.ClassroomId) || db.AnnouncementViews.Any(v => v.AnnouncementId == id && v.UserId == u.Id))
            .Select(u => new
            {
                u.Id, u.FullName, u.Avatar, ClassName = u.Classroom != null ? u.Classroom.Name : null,
                SeenAt = db.AnnouncementViews.Where(v => v.AnnouncementId == id && v.UserId == u.Id).Select(v => (DateTime?)v.LastSeenAt).FirstOrDefault(),
            })
            .ToListAsync();
        return Ok(rows.OrderByDescending(r => r.SeenAt).ThenBy(r => r.FullName)
            .Select(r => new AnnouncementViewer(r.Id, r.FullName, r.Avatar, r.ClassName, r.SeenAt is { } s ? Utc(s) : null)).ToList());
    }

    // Announcements meant for a student in this class (no class = only the "all classes" ones).
    internal static IQueryable<Announcement> Visible(AppDb db, int? classId) =>
        db.Announcements.Where(a => a.AllClasses || a.Classrooms.Any(c => c.Id == classId));

    // SQLite hands DateTime back without a kind; they are stored as UTC, so say so (the JSON gets a "Z").
    static DateTime Utc(DateTime d) => DateTime.SpecifyKind(d, DateTimeKind.Utc);
}
