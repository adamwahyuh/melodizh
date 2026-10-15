using Melodizh.Api.Controllers;

namespace Melodizh.Api.Routes;

// Every API route in one place; the handlers live in Controllers/.
public static class ApiRoutes
{
    public static void MapApiRoutes(this WebApplication app)
    {
        // username + password; kids don't have email and can't register themselves
        var auth = app.MapGroup("/api/auth");
        auth.MapPost("/login", AuthController.Login);
        auth.MapPost("/teacher/login", AuthController.TeacherLogin);

        var api = app.MapGroup("/api").RequireAuthorization();
        api.MapGet("/me", MeController.Me);
        api.MapGet("/me/progress", MeController.Progress);
        api.MapGet("/songs", SongsController.List);
        api.MapGet("/songs/{id:int}", SongsController.Get);
        api.MapPost("/me/password", MeController.ChangePassword);
        api.MapPut("/me/profile", MeController.UpdateProfile);
        api.MapGet("/avatars", MeController.Avatars);
        api.MapPost("/songs/{id:int}/complete", SongsController.Complete);
        api.MapPost("/blanks/{id:int}/answer", BlanksController.Answer);
        api.MapGet("/ranking", RankingController.Class);
        api.MapGet("/profiles/{id}", ProfilesController.Get);

        var teacher = api.MapGroup("").RequireAuthorization(Http.TeacherRole);
        teacher.MapPut("/songs/{id:int}/timings", SongsController.SaveTimings);
        teacher.MapGet("/classes", ClassesController.List);
        teacher.MapPost("/classes", ClassesController.Create);
        teacher.MapPut("/classes/{id:int}", ClassesController.Rename);
        teacher.MapDelete("/classes/{id:int}", ClassesController.Delete);
        teacher.MapGet("/students", StudentsController.List);
        teacher.MapPost("/students", StudentsController.Create);
        teacher.MapPut("/students/{id}", StudentsController.Update);
        teacher.MapDelete("/students/{id}", StudentsController.Delete);
    }
}
