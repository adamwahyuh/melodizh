namespace Melodizh.Api.Dtos.Responses;

// Username is null unless the viewer is the owner or a teacher; Songs/Tenses are null for teachers.
public record ProfileResponse(
    string Id, string? Username, string FullName, string? Avatar, string? Mood, string? ClassName,
    bool IsTeacher, bool IsMe, int Points, int? Rank, int ClassSize,
    List<SongSummary>? Songs, List<TenseProgress>? Tenses);
