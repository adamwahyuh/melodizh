using Melodizh.Api.Controllers;
using Melodizh.Api.Dtos;
using Melodizh.Api.Dtos.Responses;

namespace Melodizh.Api.Routes;

// Every API route in one place; the handlers live in Controllers/.
// Returns<T>() tells Swagger what `data` holds; every response is an ApiResponse (see Http.Ok / Http.Error).
public static class ApiRoutes
{
    public static void MapApiRoutes(this WebApplication app)
    {
        // username + password; kids don't have email and can't register themselves
        var auth = app.MapGroup("/api/auth").WithTags("Auth").Returns<object>(400, 401, 429);
        auth.MapPost("/login", AuthController.Login).Returns<TokenResponse>();
        auth.MapPost("/teacher/login", AuthController.TeacherLogin).Returns<TokenResponse>();

        // WebSocket; it checks the token itself (sent as the first message), so the route is anonymous
        app.Map("/api/live", LiveController.Connect).ExcludeFromDescription();

        var api = app.MapGroup("/api").RequireAuthorization().Returns<object>(400, 401, 404);
        api.MapGet("/me", MeController.Me).WithTags("Me").Returns<MeResponse>();
        api.MapGet("/me/progress", MeController.Progress).WithTags("Me").Returns<List<TenseProgress>>();
        api.MapPost("/me/password", MeController.ChangePassword).WithTags("Me").Returns<object>();
        api.MapPut("/me/profile", MeController.UpdateProfile).WithTags("Me").Returns<object>();
        api.MapGet("/avatars", MeController.Avatars).WithTags("Me").Returns<List<string>>();
        api.MapGet("/songs", SongsController.List).WithTags("Songs").Returns<List<SongSummary>>();
        api.MapGet("/songs/{id:int}", SongsController.Get).WithTags("Songs").Returns<SongDetail>();
        api.MapPost("/songs/{id:int}/complete", SongsController.Complete).WithTags("Songs").Returns<object>();
        api.MapPost("/blanks/{id:int}/answer", BlanksController.Answer).WithTags("Songs").Returns<AnswerResponse>();
        api.MapGet("/ranking", RankingController.Class).WithTags("Ranking").Returns<RankingResponse>();
        api.MapGet("/ranking/global", RankingController.Global).WithTags("Ranking").Returns<RankingResponse>();
        api.MapGet("/ranking/friends", RankingController.Friends).WithTags("Ranking").Returns<RankingResponse>().AddEndpointFilter(Http.StudentOnly);

        var friends = api.MapGroup("/friends").WithTags("Friends").AddEndpointFilter(Http.StudentOnly).Returns<object>(403);
        friends.MapGet("", FriendsController.List).Returns<FriendsResponse>();
        friends.MapGet("/search", FriendsController.Search).Returns<List<FriendSearchItem>>();
        friends.MapPost("/requests", FriendsController.Send).Returns<FriendStatus>();
        friends.MapPost("/requests/{id:int}/accept", FriendsController.Accept).Returns<object>();
        friends.MapPost("/requests/{id:int}/reject", FriendsController.Reject).Returns<object>();
        friends.MapDelete("/{userId}", FriendsController.Remove).Returns<object>();
        api.MapGet("/profiles/{id}", ProfilesController.Get).WithTags("Profiles").Returns<ProfileResponse>();
        api.MapGet("/announcements", AnnouncementsController.List).WithTags("Announcements").Returns<List<AnnouncementItem>>();

        var teacher = api.MapGroup("").RequireAuthorization(Http.TeacherRole).Returns<object>(403);
        teacher.MapPost("/songs", SongsController.Create).WithTags("Songs").Returns<CreatedSongResponse>().Returns<object>(409, 502, 503, 504);
        teacher.MapPut("/songs/{id:int}", SongsController.Update).WithTags("Songs").Returns<object>(409);
        teacher.MapDelete("/songs/{id:int}", SongsController.Delete).WithTags("Songs").Returns<object>();
        teacher.MapPut("/songs/{id:int}/timings", SongsController.SaveTimings).WithTags("Songs").Returns<object>();
        teacher.MapGet("/maintenance/completions", MaintenanceController.Completions).WithTags("Maintenance").Returns<List<StuckCompletion>>();
        teacher.MapPost("/maintenance/completions/fix", MaintenanceController.FixCompletions).WithTags("Maintenance").Returns<FixedCompletions>();
        teacher.MapGet("/classes", ClassesController.List).WithTags("Classes").Returns<List<ClassResponse>>();
        teacher.MapPost("/classes", ClassesController.Create).WithTags("Classes").Returns<ClassResponse>();
        teacher.MapPut("/classes/{id:int}", ClassesController.Rename).WithTags("Classes").Returns<object>();
        teacher.MapDelete("/classes/{id:int}", ClassesController.Delete).WithTags("Classes").Returns<object>();
        teacher.MapGet("/students", StudentsController.List).WithTags("Students").Returns<List<StudentResponse>>();
        teacher.MapPost("/students", StudentsController.Create).WithTags("Students").Returns<CreatedStudentResponse>();
        teacher.MapPut("/students/{id}", StudentsController.Update).WithTags("Students").Returns<object>();
        teacher.MapDelete("/students/{id}", StudentsController.Delete).WithTags("Students").Returns<object>();
        teacher.MapPost("/announcements", AnnouncementsController.Create).WithTags("Announcements").Returns<object>();
        teacher.MapDelete("/announcements/{id:int}", AnnouncementsController.Delete).WithTags("Announcements").Returns<object>();
        teacher.MapGet("/announcements/{id:int}/views", AnnouncementsController.Views).WithTags("Announcements").Returns<List<AnnouncementViewer>>();
    }

    // Documents ApiResponse<T> for the given status codes (200 by default) in Swagger.
    static RouteHandlerBuilder Returns<T>(this RouteHandlerBuilder b, params int[] codes) => Add<T, RouteHandlerBuilder>(b, codes);

    static RouteGroupBuilder Returns<T>(this RouteGroupBuilder b, params int[] codes) => Add<T, RouteGroupBuilder>(b, codes);

    static TBuilder Add<T, TBuilder>(TBuilder b, int[] codes) where TBuilder : IEndpointConventionBuilder
    {
        foreach (var code in codes.Length == 0 ? [200] : codes)
            b.WithMetadata(new ProducesResponseTypeMetadata(code, typeof(ApiResponse<T>), ["application/json"]));
        return b;
    }
}
