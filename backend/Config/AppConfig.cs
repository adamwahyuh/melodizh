namespace Melodizh.Api.Config;

// Settings from backend/.env (see .env.example). Real environment variables win over the file,
// and every key has a default, so the app also runs without a .env.
public record AppConfig(string AppName, string Host, int Port, string DbConnection, string SongsDir, int TokenDays, bool? Swagger, string[] CorsOrigins) // Swagger null = only in Development
{
    public string Url => $"http://{Host}:{Port}";

    public static AppConfig From(IConfiguration c) => new(
        AppName: c["APP_NAME"] ?? "Melodizh",
        Host: c["HOST"] ?? "localhost",
        Port: int.TryParse(c["PORT"], out var port) ? port : 5148,
        DbConnection: c["DB_CONNECTION"] ?? "Host=localhost;Port=5432;Database=melodizh;Username=postgres;Password=postgres",
        SongsDir: c["SONGS_DIR"] ?? Path.Combine("Data", "songs"),
        TokenDays: int.TryParse(c["TOKEN_DAYS"], out var days) ? days : 30,
        Swagger: bool.TryParse(c["SWAGGER"], out var swagger) ? swagger : null,
        CorsOrigins: (c["CORS_ORIGINS"] ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));

    // Copies KEY=VALUE lines from a .env file into the process environment (before the host reads it).
    // Blank lines and # comments are skipped, surrounding quotes are removed, existing variables are kept.
    public static void LoadDotEnv(string path)
    {
        if (!File.Exists(path)) return;
        foreach (var raw in File.ReadAllLines(path))
        {
            var line = raw.Trim();
            if (line.Length == 0 || line.StartsWith('#') || line.IndexOf('=') is var eq && eq < 1) continue;
            var key = line[..eq].Trim();
            var value = line[(eq + 1)..].Trim();
            if (value.Length >= 2 && (value[0] is '"' or '\'') && value[^1] == value[0]) value = value[1..^1];
            if (Environment.GetEnvironmentVariable(key) is null) Environment.SetEnvironmentVariable(key, value);
        }
    }
}
