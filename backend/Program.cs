using Melodizh.Api.Controllers;
using Melodizh.Api.Data;
using Melodizh.Api.Routes;
using Microsoft.AspNetCore.Authentication.BearerToken;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi(o => o.AddDocumentTransformer<BearerSecurity>()); // Swagger UI at /swagger (dev only)
builder.Services.AddDbContext<AppDb>(o => o.UseSqlite(builder.Configuration.GetConnectionString("Db")));
builder.Services.AddIdentityApiEndpoints<AppUser>(o =>
    {
        // kids' accounts: simple passwords (internal app)
        o.Password.RequireDigit = false;
        o.Password.RequireUppercase = false;
        o.Password.RequireLowercase = false;
        o.Password.RequireNonAlphanumeric = false;
        o.Password.RequiredLength = 4;
    })
    .AddRoles<IdentityRole>() // puts role claims in the bearer token
    .AddEntityFrameworkStores<AppDb>();
builder.Services.Configure<BearerTokenOptions>(IdentityConstants.BearerScheme,
    o => o.BearerTokenExpiration = TimeSpan.FromDays(30)); // kids shouldn't be logged out mid-week
builder.Services.AddAuthorizationBuilder()
    .AddPolicy(Http.TeacherRole, p => p.RequireRole(Http.TeacherRole));

var app = builder.Build();
await app.InitDatabase();
app.UseApiErrorHandler();
// explicit, so 401/403 from auth pass through the error handler (the implicit ones would run before it)
app.UseAuthentication();
app.UseAuthorization();
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(o => o.SwaggerEndpoint("/openapi/v1.json", "Melodizh API"));
}
// avatar images are public (an <img> can't send the bearer token); /api so the Vite proxy forwards them
Directory.CreateDirectory(MeController.AvatarDir(app.Environment));
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(MeController.AvatarDir(app.Environment)),
    RequestPath = "/api/avatars",
});
app.MapApiRoutes();
app.Run();
