using Melodizh.Api.Config;
using Melodizh.Api.Controllers;
using Melodizh.Api.Data;
using Melodizh.Api.Routes;
using Microsoft.AspNetCore.Authentication.BearerToken;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;

AppConfig.LoadDotEnv(Path.Combine(Directory.GetCurrentDirectory(), ".env")); // before CreateBuilder, so ASPNETCORE_ENVIRONMENT applies too
var builder = WebApplication.CreateBuilder(args);
var config = AppConfig.From(builder.Configuration);
builder.WebHost.UseUrls(config.Url);

builder.Services.AddOpenApi(o => o
    .AddDocumentTransformer<BearerSecurity>()
    .AddDocumentTransformer((doc, _, _) => { doc.Info.Title = $"{config.AppName} API"; return Task.CompletedTask; })); // Swagger UI at /swagger
builder.Services.AddDbContext<AppDb>(o => o.UseSqlite($"Data Source={config.DbPath}"));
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
    o => o.BearerTokenExpiration = TimeSpan.FromDays(config.TokenDays)); // long by default: kids shouldn't be logged out mid-week
if (config.CorsOrigins.Length > 0)
    builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(config.CorsOrigins).AllowAnyHeader().AllowAnyMethod()));
builder.Services.AddAuthorizationBuilder()
    .AddPolicy(Http.TeacherRole, p => p.RequireRole(Http.TeacherRole));

var app = builder.Build();
await app.InitDatabase();
app.UseApiErrorHandler();
if (config.CorsOrigins.Length > 0) app.UseCors();
// explicit, so 401/403 from auth pass through the error handler (the implicit ones would run before it)
app.UseAuthentication();
app.UseAuthorization();
if (config.Swagger ?? app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(o => { o.SwaggerEndpoint("/openapi/v1.json", $"{config.AppName} API"); o.DocumentTitle = $"{config.AppName} API"; });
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
