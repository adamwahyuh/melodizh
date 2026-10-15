namespace Melodizh.Api.Dtos.Requests;

public record ChangePasswordRequest(string? CurrentPassword, string? NewPassword);
public record UpdateProfileRequest(string? FullName, string? Avatar, string? Mood); // Avatar/Mood null = none
