using System.Globalization;
using System.Text.Json;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Melodizh.Api.Data;

// One-time move from the old SQLite database to Postgres: dotnet run -- import-sqlite melodizh.db
// Creates the schema (migrations), empties it, copies every table row by row with the same ids, then moves each
// id sequence past the copied ids. Password hashes are copied too, so everyone keeps their login.
// Refuses to run when Postgres already has accounts, so it can't overwrite real data. The SQLite file is only read.
public static class SqliteImport
{
    // Parents before children, so every foreign key already exists when its row is inserted.
    static readonly string[] Tables =
    [
        "Classrooms", "AspNetRoles", "AspNetUsers", "AspNetRoleClaims", "AspNetUserClaims", "AspNetUserLogins",
        "AspNetUserRoles", "AspNetUserTokens", "Songs", "LyricLines", "Blanks", "Attempts", "SongCompletions",
        "Friendships", "Announcements", "AnnouncementClassroom", "AnnouncementViews",
    ];

    public static async Task Run(WebApplication app, string sqlitePath)
    {
        if (!File.Exists(sqlitePath)) throw new FileNotFoundException($"SQLite file not found: {sqlitePath}");
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDb>();
        await db.Database.MigrateAsync();
        if (await db.Users.AnyAsync()) throw new InvalidOperationException("Postgres already has accounts; import only into a fresh database.");

        var pg = (NpgsqlConnection)db.Database.GetDbConnection();
        await pg.OpenAsync();
        // a new table that isn't listed here would silently be left behind
        var pgTables = await Strings(pg, "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name <> '__EFMigrationsHistory'");
        if (pgTables.Except(Tables).ToList() is { Count: > 0 } missing) throw new InvalidOperationException("Not in SqliteImport.Tables: " + string.Join(", ", missing));

        await using var sqlite = new SqliteConnection($"Data Source={sqlitePath};Mode=ReadOnly");
        await sqlite.OpenAsync();
        await using var tx = await pg.BeginTransactionAsync();
        // drops what the migration seeded (Kelas 1-12): the SQLite rows replace it with their own ids
        await Exec(pg, "TRUNCATE " + string.Join(", ", Tables.Select(Quote)) + " RESTART IDENTITY CASCADE", tx);
        foreach (var table in Tables)
        {
            // an older SQLite file may lack newer columns (e.g. Songs.DeletedAt): those get their Postgres default / null
            var have = await SqliteColumns(sqlite, table);
            var columns = (await Columns(pg, table)).Where(c => have.Contains(c.Name)).ToList();
            var copied = 0;
            using (var read = sqlite.CreateCommand())
            {
                read.CommandText = $"SELECT {string.Join(", ", columns.Select(c => Quote(c.Name)))} FROM {Quote(table)}";
                await using var rows = await read.ExecuteReaderAsync();
                await using var insert = new NpgsqlCommand(
                    $"INSERT INTO {Quote(table)} ({string.Join(", ", columns.Select(c => Quote(c.Name)))}) VALUES ({string.Join(", ", columns.Select((_, i) => "@p" + i))})", pg, tx);
                while (await rows.ReadAsync())
                {
                    insert.Parameters.Clear();
                    for (var i = 0; i < columns.Count; i++) insert.Parameters.AddWithValue("p" + i, Convert(rows.GetValue(i), columns[i].Type, table, columns[i].Name));
                    await insert.ExecuteNonQueryAsync();
                    copied++;
                }
            }
            if (table == "Songs") copied += await RestoreDeletedSongs(sqlite, pg, tx);
            foreach (var c in columns.Where(c => c.Identity))
                await Exec(pg, $"SELECT setval(pg_get_serial_sequence('{Quote(table)}', '{c.Name}'), COALESCE(MAX({Quote(c.Name)}), 1), MAX({Quote(c.Name)}) IS NOT NULL) FROM {Quote(table)}", tx);
            Console.WriteLine($"{table}: {copied}");
        }
        // as the BackfillSongCompletions migration did for SQLite: songs with every blank answered count as finished
        await Exec(pg, """
            INSERT INTO "SongCompletions" ("UserId", "SongId", "CompletedAt")
            SELECT a."UserId", l."SongId", MAX(a."CreatedAt")
            FROM "Attempts" a JOIN "Blanks" b ON b."Id" = a."BlankId" JOIN "LyricLines" l ON l."Id" = b."LyricLineId"
            GROUP BY a."UserId", l."SongId"
            HAVING COUNT(DISTINCT a."BlankId") = (SELECT COUNT(*) FROM "Blanks" b2 JOIN "LyricLines" l2 ON l2."Id" = b2."LyricLineId" WHERE l2."SongId" = l."SongId")
            ON CONFLICT DO NOTHING
            """, tx);
        await tx.CommitAsync();
        Console.WriteLine("Import done.");
    }

    // Songs deleted for real before soft delete existed left their lines, blanks and the kids' attempts (and points)
    // behind; SQLite didn't stop that, Postgres would. Put each such song back as a soft-deleted placeholder.
    static async Task<int> RestoreDeletedSongs(SqliteConnection sqlite, NpgsqlConnection pg, NpgsqlTransaction tx)
    {
        using var read = sqlite.CreateCommand();
        read.CommandText = "SELECT DISTINCT SongId FROM LyricLines WHERE SongId NOT IN (SELECT Id FROM Songs)";
        var ids = new List<long>();
        await using (var r = await read.ExecuteReaderAsync()) while (await r.ReadAsync()) ids.Add(r.GetInt64(0));
        foreach (var id in ids)
        {
            await using var insert = new NpgsqlCommand(
                "INSERT INTO \"Songs\" (\"Id\", \"Slug\", \"Title\", \"Artist\", \"YoutubeId\", \"Category\", \"DeletedAt\") VALUES (@id, @slug, '(lagu terhapus)', '', '', 'Lainnya', now())", pg, tx);
            insert.Parameters.AddWithValue("id", (int)id);
            insert.Parameters.AddWithValue("slug", $"deleted-{id}");
            await insert.ExecuteNonQueryAsync();
            Console.WriteLine($"Songs: restored deleted song {id} as a placeholder (its lines and answers are kept)");
        }
        return ids.Count;
    }

    // SQLite keeps booleans as 0/1, dates as text and the Options list as JSON text; Postgres wants real types.
    static object Convert(object value, string type, string table, string column) => value is DBNull ? value : type switch
    {
        "boolean" => System.Convert.ToInt64(value) != 0,
        "integer" => System.Convert.ToInt32(value),
        "bigint" => System.Convert.ToInt64(value),
        "text" or "character varying" => System.Convert.ToString(value, CultureInfo.InvariantCulture)!,
        // EF stored UTC; LockoutEnd carries an offset ("+00:00"), the rest none
        "timestamp with time zone" => DateTimeOffset.Parse((string)value, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal).UtcDateTime,
        "date" => DateOnly.Parse((string)value, CultureInfo.InvariantCulture),
        "ARRAY" => JsonSerializer.Deserialize<string[]>((string)value)!,
        _ => throw new InvalidOperationException($"{table}.{column}: no conversion for {type}"),
    };

    record Column(string Name, string Type, bool Identity);

    static async Task<List<Column>> Columns(NpgsqlConnection pg, string table)
    {
        await using var cmd = new NpgsqlCommand("SELECT column_name, data_type, is_identity = 'YES' FROM information_schema.columns WHERE table_schema = 'public' AND table_name = @t ORDER BY ordinal_position", pg);
        cmd.Parameters.AddWithValue("t", table);
        await using var r = await cmd.ExecuteReaderAsync();
        var list = new List<Column>();
        while (await r.ReadAsync()) list.Add(new Column(r.GetString(0), r.GetString(1), r.GetBoolean(2)));
        return list;
    }

    static async Task<HashSet<string>> SqliteColumns(SqliteConnection sqlite, string table)
    {
        using var cmd = sqlite.CreateCommand();
        cmd.CommandText = $"SELECT name FROM pragma_table_info('{table}')";
        await using var r = await cmd.ExecuteReaderAsync();
        var set = new HashSet<string>();
        while (await r.ReadAsync()) set.Add(r.GetString(0));
        return set;
    }

    static async Task<List<string>> Strings(NpgsqlConnection pg, string sql)
    {
        await using var cmd = new NpgsqlCommand(sql, pg);
        await using var r = await cmd.ExecuteReaderAsync();
        var list = new List<string>();
        while (await r.ReadAsync()) list.Add(r.GetString(0));
        return list;
    }

    static async Task Exec(NpgsqlConnection pg, string sql, NpgsqlTransaction? tx = null)
    {
        await using var cmd = new NpgsqlCommand(sql, pg, tx);
        await cmd.ExecuteNonQueryAsync();
    }

    static string Quote(string name) => "\"" + name + "\"";
}
