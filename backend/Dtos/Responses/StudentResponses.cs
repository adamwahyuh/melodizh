namespace Melodizh.Api.Dtos.Responses;

public record StudentResponse(string Id, string? Username, string FullName, string? Avatar, int? ClassId, int Solved);
public record CreatedStudentResponse(string Id);
