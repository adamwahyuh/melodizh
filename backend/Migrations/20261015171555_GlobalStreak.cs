using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Melodizh.Api.Migrations
{
    /// <inheritdoc />
    public partial class GlobalStreak : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "BestStreak",
                table: "AspNetUsers",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "CurrentStreak",
                table: "AspNetUsers",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            // Backfill from past answers, oldest first: a run of correct answers is the rows that share
            // the same count of wrong answers so far (grp). Best = longest run; current = the run after the last wrong one.
            const string runs = """
                WITH g AS (
                    SELECT UserId, IsCorrect, SUM(CASE WHEN IsCorrect THEN 0 ELSE 1 END) OVER (PARTITION BY UserId ORDER BY Id) AS grp
                    FROM Attempts),
                runs AS (SELECT UserId, grp, COUNT(*) AS n FROM g WHERE IsCorrect GROUP BY UserId, grp)
                """;
            migrationBuilder.Sql(runs + """
                UPDATE AspNetUsers SET BestStreak = r.best
                FROM (SELECT UserId, MAX(n) AS best FROM runs GROUP BY UserId) r WHERE r.UserId = AspNetUsers.Id;
                """);
            migrationBuilder.Sql(runs + """
                UPDATE AspNetUsers SET CurrentStreak = r.n
                FROM runs r
                WHERE r.UserId = AspNetUsers.Id
                  AND r.grp = (SELECT COUNT(*) FROM Attempts a WHERE a.UserId = AspNetUsers.Id AND NOT a.IsCorrect);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BestStreak",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "CurrentStreak",
                table: "AspNetUsers");
        }
    }
}
