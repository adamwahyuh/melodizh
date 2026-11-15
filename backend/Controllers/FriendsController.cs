using System.Security.Claims;
using Melodizh.Api.Data;
using Melodizh.Api.Dtos.Requests;
using Melodizh.Api.Dtos.Responses;
using Microsoft.EntityFrameworkCore;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

// Students only (StudentOnly filter in ApiRoutes). Friends can open each other's profiles and have their own leaderboard.
public static class FriendsController
{
    public static async Task<IResult> List(AppDb db, ClaimsPrincipal user)
    {
        var uid = UserId(user);
        var links = await db.Friendships.Where(f => f.RequesterId == uid || f.AddresseeId == uid)
            .OrderByDescending(f => f.CreatedAt)
            .Select(f => new { f.Id, f.Accepted, Outgoing = f.RequesterId == uid, OtherId = f.RequesterId == uid ? f.AddresseeId : f.RequesterId })
            .ToListAsync();
        var ids = links.Select(l => l.OtherId).ToList();
        var users = await Project(db, db.Users.Where(u => ids.Contains(u.Id))).ToDictionaryAsync(u => u.Id);
        var rows = links.Select(l => new { l.Id, l.Accepted, l.Outgoing, User = users[l.OtherId] }).ToList();
        return Ok(new FriendsResponse(
            rows.Where(r => r.Accepted).Select(r => r.User).OrderBy(u => u.FullName).ToList(),
            rows.Where(r => !r.Accepted && !r.Outgoing).Select(r => new FriendRequestItem(r.Id, r.User)).ToList(),
            rows.Where(r => !r.Accepted && r.Outgoing).Select(r => new FriendRequestItem(r.Id, r.User)).ToList()));
    }

    // Students by (part of their) full name, to send a request to. Same names the global leaderboard already shows.
    public static async Task<IResult> Search(string? q, AppDb db, ClaimsPrincipal user)
    {
        var uid = UserId(user);
        var term = q?.Trim() ?? "";
        if (term.Length is < 2 or > 60) return Error("Ketik minimal 2 huruf nama temanmu.");
        var pattern = "%" + term.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_") + "%";
        var found = await Project(db, Students(db).Where(u => u.Id != uid && EF.Functions.ILike(u.FullName, pattern, "\\"))
            .OrderBy(u => u.FullName).Take(20)).ToListAsync();
        var ids = found.Select(u => u.Id).ToList();
        var links = await db.Friendships
            .Where(f => (f.RequesterId == uid && ids.Contains(f.AddresseeId)) || (f.AddresseeId == uid && ids.Contains(f.RequesterId)))
            .ToListAsync();
        return Ok(found.Select(u => new FriendSearchItem(u, StatusOf(links.FirstOrDefault(f => f.RequesterId == u.Id || f.AddresseeId == u.Id), uid))).ToList());
    }

    // If the other student already asked me, sending a request back just accepts theirs.
    public static async Task<IResult> Send(SendFriendRequest req, AppDb db, ClaimsPrincipal user)
    {
        var uid = UserId(user);
        var to = req.UserId ?? "";
        if (to == uid) return Error("Tidak bisa berteman dengan diri sendiri.");
        if (!await Students(db).AnyAsync(u => u.Id == to)) return NotFound("Murid tidak ditemukan.");
        var link = await Between(db, uid, to).FirstOrDefaultAsync();
        if (link is { Accepted: true }) return Error("Kalian sudah berteman.");
        if (link?.RequesterId == uid) return Error("Permintaan pertemanan sudah dikirim.");
        if (link is not null)
        {
            link.Accepted = true;
            await db.SaveChangesAsync();
            return Ok(new FriendStatus("friends", null), "Kalian sekarang berteman!");
        }
        var f = new Friendship { RequesterId = uid, AddresseeId = to };
        db.Friendships.Add(f);
        await db.SaveChangesAsync();
        return Ok(new FriendStatus("outgoing", null), "Permintaan pertemanan dikirim.");
    }

    public static async Task<IResult> Accept(int id, AppDb db, ClaimsPrincipal user)
    {
        var f = await Incoming(db, id, UserId(user));
        if (f is null) return NotFound("Permintaan pertemanan tidak ditemukan.");
        f.Accepted = true;
        await db.SaveChangesAsync();
        return Ok("Kalian sekarang berteman!");
    }

    public static async Task<IResult> Reject(int id, AppDb db, ClaimsPrincipal user)
    {
        var f = await Incoming(db, id, UserId(user));
        if (f is null) return NotFound("Permintaan pertemanan tidak ditemukan.");
        db.Friendships.Remove(f);
        await db.SaveChangesAsync();
        return Ok("Permintaan pertemanan ditolak.");
    }

    // Unfriend, or cancel a request I sent.
    public static async Task<IResult> Remove(string userId, AppDb db, ClaimsPrincipal user)
    {
        var deleted = await Between(db, UserId(user), userId).ExecuteDeleteAsync();
        return deleted == 0 ? NotFound("Pertemanan tidak ditemukan.") : Ok("Pertemanan dihapus.");
    }

    // Ids of my accepted friends (for the friends leaderboard and the profile rule).
    internal static IQueryable<string> FriendIds(AppDb db, string uid) =>
        db.Friendships.Where(f => f.Accepted && (f.RequesterId == uid || f.AddresseeId == uid))
            .Select(f => f.RequesterId == uid ? f.AddresseeId : f.RequesterId);

    internal static async Task<FriendStatus> Status(AppDb db, string uid, string other) =>
        StatusOf(await Between(db, uid, other).FirstOrDefaultAsync(), uid);

    static FriendStatus StatusOf(Friendship? f, string uid) =>
        f is null ? new("none", null)
        : f.Accepted ? new("friends", null)
        : f.RequesterId == uid ? new("outgoing", null)
        : new("incoming", f.Id);

    static IQueryable<Friendship> Between(AppDb db, string a, string b) =>
        db.Friendships.Where(f => (f.RequesterId == a && f.AddresseeId == b) || (f.RequesterId == b && f.AddresseeId == a));

    static Task<Friendship?> Incoming(AppDb db, int id, string uid) =>
        db.Friendships.FirstOrDefaultAsync(f => f.Id == id && f.AddresseeId == uid && !f.Accepted);

    internal static IQueryable<AppUser> Students(AppDb db)
    {
        var teacherIds = db.UserRoles.Where(r => db.Roles.Any(x => x.Id == r.RoleId && x.Name == TeacherRole)).Select(r => r.UserId);
        return db.Users.Where(u => !teacherIds.Contains(u.Id));
    }

    internal static IQueryable<FriendUser> Project(AppDb db, IQueryable<AppUser> users) => users.Select(u => new FriendUser(
        u.Id, u.FullName, u.Avatar, u.Classroom != null ? u.Classroom.Name : null, db.Attempts.Where(a => a.UserId == u.Id).Sum(a => a.Points), u.BestStreak));
}
