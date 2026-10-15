namespace Melodizh.Api.Dtos;

// Every API response, success or error, has this shape: { statusCode, message, data }.
// Errors have data = null. Build them with Http.Ok / Http.Error (or throw ApiException).
public record ApiResponse<T>(int StatusCode, string Message, T? Data);
