namespace Melodizh.Api.Dtos.Requests;

// ClassIds null or empty = every class
public record AnnouncementRequest(string? Title, string? Body, List<int>? ClassIds);
