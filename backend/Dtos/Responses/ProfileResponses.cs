namespace Melodizh.Api.Dtos.Responses;

// Username is null unless the viewer is the owner or a teacher; Songs/Tenses are null for teachers.
// Friendship: the viewer's friend status with this student (null on your own profile or when a teacher is involved).
public record ProfileResponse(
    string Id, long Uid, string? Username, string FullName, string? Avatar, string? Mood, string? ClassName,
    string? Gender, string? School, // no birth date: only its owner sees it, in /api/me (settings)
    bool IsTeacher, bool IsMe, int Points, int CurrentStreak, int BestStreak, int? Rank, int ClassSize,
    List<SongSummary>? Songs, List<TenseProgress>? Tenses, FriendStatus? Friendship);
