using Melodizh.Api.Dtos;
using Microsoft.AspNetCore.Diagnostics;

namespace Melodizh.Api.Controllers;

// Throw from anywhere (controller, helper, service) to answer with an error: throw new ApiException("Pesan.", 404);
public class ApiException(string message, int statusCode = 400) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
}

// Turns every error into an ApiResponse: thrown exceptions, and empty error responses
// from the framework (401/403 from auth, 404 for unknown routes, 400 for unreadable JSON).
public static class ErrorHandler
{
    public static void UseApiErrorHandler(this WebApplication app)
    {
        app.UseExceptionHandler(e => e.Run(async ctx =>
        {
            var ex = ctx.Features.Get<IExceptionHandlerFeature>()?.Error;
            var (status, message) = ex switch
            {
                ApiException a => (a.StatusCode, a.Message),
                BadHttpRequestException b => (b.StatusCode, "Data yang dikirim tidak valid."),
                _ => (500, "Terjadi kesalahan di server."), // details stay in the log, not in the response
            };
            await Write(ctx, status, message);
        }));

        app.UseStatusCodePages(ctx => Write(ctx.HttpContext, ctx.HttpContext.Response.StatusCode, ctx.HttpContext.Response.StatusCode switch
        {
            401 => "Silakan masuk dulu.",
            403 => "Kamu tidak punya akses ke sini.",
            404 => "Data tidak ditemukan.",
            405 => "Metode tidak didukung.",
            429 => "Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi ya.",
            _ => "Terjadi kesalahan.",
        }));
    }

    static Task Write(HttpContext ctx, int status, string message)
    {
        ctx.Response.StatusCode = status;
        return ctx.Response.WriteAsJsonAsync(new ApiResponse<object>(status, message, null));
    }
}
