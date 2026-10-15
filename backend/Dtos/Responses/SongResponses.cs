namespace Melodizh.Api.Dtos.Responses;

public record SongSummary(
    int Id, string Title, string Artist, string YoutubeId, string Category, List<string> Tenses,
    int TotalBlanks, int CorrectBlanks, int AnsweredBlanks, int Points, bool Completed);

// Text has the blank word masked as ___ and the answer is never included.
public record SongDetail(int Id, string Title, string Artist, string YoutubeId, bool Completed, List<LineResponse> Lines);
public record LineResponse(int Id, int StartTimeMs, string Text, BlankResponse? Blank);
public record BlankResponse(int Id, int WordIndex, int TimeMs, string Tense, List<string> Options);
