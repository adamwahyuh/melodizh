namespace Melodizh.Api.Dtos.Responses;

public record RankingResponse(string? ClassName, List<RankingRow> Students);
public record RankingRow(string Id, int Rank, string FullName, string? Avatar, int Points, bool IsMe);
