using Melodizh.Api.Config;
using Melodizh.Api.Controllers;
using Melodizh.Api.Data;
using Melodizh.Api.Routes;
using Microsoft.AspNetCore.Authentication.BearerToken;
using Microsoft.AspNetCore.HttpOverrides;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;

AppConfig.LoadDotEnv(Path.Combine(Directory.GetCurrentDirectory(), ".env")); // before CreateBuilder, so ASPNETCORE_ENVIRONMENT applies too
var builder = WebApplication.CreateBuilder(args);
var config = AppConfig.From(builder.Configuration);
builder.WebHost.UseUrls(config.Url);
builder.Services.AddSingleton(config);

builder.Services.AddOpenApi(o => o
    .AddDocumentTransformer<BearerSecurity>()
    .AddDocumentTransformer((doc, _, _) => { doc.Info.Title = $"{config.AppName} API"; return Task.CompletedTask; })); // Swagger UI at /swagger
builder.Services.AddDbContext<AppDb>(o => o.UseNpgsql(config.DbConnection));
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
// Flood protection: every API request counts against its user (logged in) or its IP (not logged in), per minute.
// Per user rather than per IP for logged-in requests, since a whole class at school shares one IP.
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests; // the error handler turns it into an ApiResponse
    o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx =>
        ctx.User.Identity?.IsAuthenticated == true
            ? RateLimitPartition.GetFixedWindowLimiter("user:" + Http.UserId(ctx.User), _ => new() { PermitLimit = 120, Window = TimeSpan.FromMinutes(1) })
            // logins and /api/live connects; roomy enough for a class logging in at once from one IP
            : RateLimitPartition.GetFixedWindowLimiter("ip:" + ctx.Connection.RemoteIpAddress, _ => new() { PermitLimit = 300, Window = TimeSpan.FromMinutes(1) }));
    o.OnRejected = (ctx, _) =>
    {
        if (ctx.Lease.TryGetMetadata(MetadataName.RetryAfter, out var wait))
            ctx.HttpContext.Response.Headers.RetryAfter = ((int)Math.Ceiling(wait.TotalSeconds)).ToString();
        return ValueTask.CompletedTask;
    };
});
builder.Services.AddAuthorizationBuilder()
    .AddPolicy(Http.TeacherRole, p => p.RequireRole(Http.TeacherRole));

var app = builder.Build();
// one-time move from the old SQLite database: dotnet run -- import-sqlite melodizh.db (see Data/SqliteImport.cs)
if (args is ["import-sqlite", var sqlitePath])
{
    await SqliteImport.Run(app, sqlitePath);
    return;
}
await app.InitDatabase();
// behind nginx: take the client's IP (rate limiter) and scheme from X-Forwarded-*; only trusted from loopback (the default)
app.UseForwardedHeaders(new ForwardedHeadersOptions { ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto });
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
// GIFs for the in-app guide (/panduan); public for the same <img> reason
var guidanceDir = Path.Combine(app.Environment.ContentRootPath, "Data", "GuidanceAssets");
Directory.CreateDirectory(guidanceDir);
app.UseStaticFiles(new StaticFileOptions { FileProvider = new PhysicalFileProvider(guidanceDir), RequestPath = "/api/guidance" });
// /api/live (LiveController): pings every 15s and drops a client that doesn't answer, so closed laptops go offline
app.UseWebSockets(new WebSocketOptions { KeepAliveInterval = TimeSpan.FromSeconds(15), KeepAliveTimeout = TimeSpan.FromSeconds(15) });
app.UseRateLimiter(); // after the avatars (a leaderboard loads many) and after authentication (it partitions by user)
app.MapApiRoutes();
app.Run();
