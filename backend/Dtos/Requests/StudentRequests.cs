namespace Melodizh.Api.Dtos.Requests;

public record CreateStudentRequest(string? Username, string? FullName, string? Password, int? ClassId);
public record UpdateStudentRequest(string? FullName, int? ClassId, string? Password); // Password null/empty = keep
