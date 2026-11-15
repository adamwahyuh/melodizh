namespace Melodizh.Api.Dtos.Responses;

// A song whose blanks a student has all answered, but which isn't marked finished.
public record StuckCompletion(string UserId, string FullName, string? ClassName, int SongId, string SongTitle, int Blanks, DateTime LastAnswerAt);
public record FixedCompletions(int Fixed);
