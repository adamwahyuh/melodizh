using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Security.Claims;
using System.Text.Json;
using Melodizh.Api.Data;
using Melodizh.Api.Dtos;
using Melodizh.Api.Dtos.Responses;
using Microsoft.AspNetCore.Authentication.BearerToken;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using static Melodizh.Api.Controllers.Http;

namespace Melodizh.Api.Controllers;

// Who is online and which song they have open, live for teachers (UI /live).
// One WebSocket at /api/live. The first message is { token } (the bearer token; not in the URL, which would land in
// the request logs). Students then send { songId } whenever they open or leave a song; teachers get the whole list
// as an ApiResponse<List<LiveStudent>> on connect and after every change.
// shortcut: presence lives in this process's memory, fine for one server; with several instances use a shared store.
public static class LiveController
{
    sealed class Conn(WebSocket socket)
    {
        public readonly WebSocket Socket = socket;
        public readonly SemaphoreSlim SendLock = new(1, 1); // a WebSocket allows one send at a time
        public LiveStudent? Student; // null = a teacher watching
    }

    record Hello(string? Token);
    record Status(int? SongId);

    static readonly ConcurrentDictionary<Conn, byte> Conns = new();
    static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    const int MaxMessageBytes = 4096;

    public static async Task Connect(HttpContext ctx, AppDb db, IOptionsMonitor<BearerTokenOptions> bearer)
    {
        if (!ctx.WebSockets.IsWebSocketRequest) { ctx.Response.StatusCode = 400; return; }
        using var socket = await ctx.WebSockets.AcceptWebSocketAsync();
        var conn = new Conn(socket);
        try
        {
            using var helloTimeout = CancellationTokenSource.CreateLinkedTokenSource(ctx.RequestAborted);
            helloTimeout.CancelAfter(TimeSpan.FromSeconds(10));
            var (_, hello) = await Receive<Hello>(socket, helloTimeout.Token);
            if (Authenticate(hello?.Token, bearer) is not { } user)
            {
                await socket.CloseAsync(WebSocketCloseStatus.PolicyViolation, "Silakan masuk dulu.", ctx.RequestAborted);
                return;
            }

            if (IsTeacher(user))
            {
                Conns[conn] = 0;
                await Send(conn, SnapshotBytes());
                while (!(await Receive<Status>(socket, ctx.RequestAborted)).Closed) { } // teachers only listen
                return;
            }

            var uid = UserId(user);
            var me = await db.Users.Where(u => u.Id == uid)
                .Select(u => new { u.FullName, u.Avatar, ClassName = u.Classroom != null ? u.Classroom.Name : null }).FirstOrDefaultAsync();
            if (me is null) return;
            conn.Student = new LiveStudent(uid, me.FullName, me.Avatar, me.ClassName, DateTime.UtcNow, null, null, null);
            Conns[conn] = 0;
            await Broadcast();
            while (await Receive<Status>(socket, ctx.RequestAborted) is { Closed: false } msg)
            {
                if (msg.Value is null || msg.Value.SongId == conn.Student.SongId) continue;
                // deleted songs are hidden by the Songs query filter, so they show as "not playing"
                var song = msg.Value.SongId is { } id ? await db.Songs.Where(s => s.Id == id).Select(s => new { s.Id, s.Title }).FirstOrDefaultAsync() : null;
                conn.Student = conn.Student with { SongId = song?.Id, SongTitle = song?.Title, SongSince = song is null ? null : DateTime.UtcNow };
                await Broadcast();
            }
        }
        catch (Exception e) when (e is WebSocketException or OperationCanceledException) { } // dropped connection
        finally
        {
            if (Conns.TryRemove(conn, out _) && conn.Student is not null) await Broadcast();
        }
    }

    // the same check the bearer handler does for a normal request
    static ClaimsPrincipal? Authenticate(string? token, IOptionsMonitor<BearerTokenOptions> bearer)
    {
        if (string.IsNullOrEmpty(token)) return null;
        var ticket = bearer.Get(IdentityConstants.BearerScheme).BearerTokenProtector.Unprotect(token);
        return ticket?.Properties.ExpiresUtc > DateTimeOffset.UtcNow ? ticket.Principal : null;
    }

    // Closed = the client hung up; Value = null for a message that isn't the expected JSON (ignored).
    static async Task<(bool Closed, T? Value)> Receive<T>(WebSocket socket, CancellationToken ct)
    {
        var buffer = new byte[1024];
        using var message = new MemoryStream();
        while (true)
        {
            var r = await socket.ReceiveAsync(buffer, ct);
            if (r.MessageType == WebSocketMessageType.Close) return (true, default);
            message.Write(buffer, 0, r.Count);
            if (message.Length > MaxMessageBytes) throw new WebSocketException("message too large");
            if (r.EndOfMessage) break;
        }
        try { return (false, JsonSerializer.Deserialize<T>(message.ToArray(), Json)); }
        catch (JsonException) { return (false, default); }
    }

    // One row per student: several tabs count once, showing the song opened most recently.
    internal static List<LiveStudent> Snapshot() => Conns.Keys.Select(c => c.Student).OfType<LiveStudent>()
        .GroupBy(s => s.UserId)
        .Select(g => g.OrderByDescending(s => s.SongSince ?? DateTime.MinValue).First() with { OnlineSince = g.Min(s => s.OnlineSince) })
        .OrderBy(s => s.FullName).ToList();

    static byte[] SnapshotBytes() => JsonSerializer.SerializeToUtf8Bytes(new ApiResponse<List<LiveStudent>>(200, "OK", Snapshot()), Json);

    static Task Broadcast()
    {
        var bytes = SnapshotBytes();
        return Task.WhenAll(Conns.Keys.Where(c => c.Student is null).Select(c => Send(c, bytes)));
    }

    static async Task Send(Conn c, byte[] bytes)
    {
        await c.SendLock.WaitAsync();
        try
        {
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(5)); // a stuck teacher can't hold up the others
            if (c.Socket.State == WebSocketState.Open) await c.Socket.SendAsync(bytes, WebSocketMessageType.Text, true, timeout.Token);
        }
        catch (Exception e) when (e is WebSocketException or OperationCanceledException) { } // its own loop cleans it up
        finally { c.SendLock.Release(); }
    }
}
