namespace Melodizh.Api.Dtos.Responses;

public record TokenResponse(string TokenType, string AccessToken, long ExpiresIn);
