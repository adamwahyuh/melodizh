namespace Melodizh.Api.Dtos.Responses;

public record RankingResponse(string? ClassName, List<RankingRow> Students);
// ClassName: only on the global and friends boards.
public record RankingRow(string Id, int Rank, string FullName, string? Avatar, int Points, int BestStreak, bool IsMe, string? ClassName);
