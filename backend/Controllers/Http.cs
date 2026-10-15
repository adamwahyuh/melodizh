using System.Security.Claims;
using Melodizh.Api.Dtos;

namespace Melodizh.Api.Controllers;

// Helpers shared by the controllers (and the "Teacher" policy in Program.cs).
// Every handler answers through Ok(...) or Error(...), so all responses are an ApiResponse.
public static class Http
{
    public const string TeacherRole = "Teacher"; // also the authorization policy name

    public static IResult Ok<T>(T data, string message = "OK") => Results.Json(new ApiResponse<T>(200, message, data));

    public static IResult Ok(string message = "OK") => Ok<object?>(null, message);

    public static IResult Error(string message, int status = 400) => Results.Json(new ApiResponse<object>(status, message, null), statusCode: status);

    public static IResult NotFound(string message = "Data tidak ditemukan.") => Error(message, 404);

    public static IResult Unauthorized(string message = "Silakan masuk dulu.") => Error(message, 401);

    // Endpoint filter for student-only routes (the friends feature): teachers get a 403.
    public static ValueTask<object?> StudentOnly(EndpointFilterInvocationContext ctx, EndpointFilterDelegate next) =>
        IsTeacher(ctx.HttpContext.User) ? ValueTask.FromResult<object?>(Error("Fitur ini hanya untuk murid.", 403)) : next(ctx);

    public static string UserId(ClaimsPrincipal u) => u.FindFirstValue(ClaimTypes.NameIdentifier)!;

    public static bool IsTeacher(ClaimsPrincipal u) => u.IsInRole(TeacherRole);
}
