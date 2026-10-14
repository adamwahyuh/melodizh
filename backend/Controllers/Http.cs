using System.Security.Claims;

namespace Melodizh.Api.Controllers;

// Helpers shared by the controllers (and the "Teacher" policy in Program.cs).
public static class Http
{
    public const string TeacherRole = "Teacher"; // also the authorization policy name

    public static IResult Error(string message, int status = 400) => Results.Json(new { error = message }, statusCode: status);

    public static string UserId(ClaimsPrincipal u) => u.FindFirstValue(ClaimTypes.NameIdentifier)!;

    public static bool IsTeacher(ClaimsPrincipal u) => u.IsInRole(TeacherRole);
}
