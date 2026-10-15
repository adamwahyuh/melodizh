namespace Melodizh.Api.Dtos.Responses;

public record MeResponse(string? Username, string FullName, string? Avatar, string? Mood, bool ProfileSetUp, string? ClassName, bool IsTeacher, int Points, int CurrentStreak, int BestStreak, int FriendRequests); // FriendRequests: incoming, not yet answered
public record TenseProgress(string Tense, int Total, int Correct);
