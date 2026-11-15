namespace Melodizh.Api.Dtos.Responses;

// A student with the app open right now, sent to teachers over the /api/live WebSocket.
// SongId/SongTitle: the song open in the player (null = elsewhere in the app); SongSince: when they opened it.
public record LiveStudent(string UserId, string FullName, string? Avatar, string? ClassName, DateTime OnlineSince, int? SongId, string? SongTitle, DateTime? SongSince);
