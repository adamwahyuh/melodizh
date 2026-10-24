namespace Melodizh.Api.Dtos.Responses;

// ProfileSetUp: false while a student still has to pick a photo + mood or fill the required birth date + gender
public record MeResponse(long Uid, string? Username, string FullName, string? Avatar, string? Mood, DateOnly? BirthDate, string? Gender, string? School, string? Email, bool ProfileSetUp, string? ClassName, bool IsTeacher, int Points, int CurrentStreak, int BestStreak, int FriendRequests, int NewAnnouncements); // FriendRequests: incoming, not yet answered; NewAnnouncements: never seen (students)
public record TenseProgress(string Tense, int Total, int Correct);
