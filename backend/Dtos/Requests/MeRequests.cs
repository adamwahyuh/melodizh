namespace Melodizh.Api.Dtos.Requests;

public record ChangePasswordRequest(string? CurrentPassword, string? NewPassword);
public record UpdateProfileRequest(string? FullName, string? Avatar, string? Mood, DateOnly? BirthDate, string? Gender, string? School, string? Email); // null = none (BirthDate/Gender required for students)
