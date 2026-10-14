using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Melodizh.Api.Data;

public class AppDb(DbContextOptions<AppDb> options) : IdentityDbContext<IdentityUser>(options)
{
    public DbSet<Song> Songs => Set<Song>();
    public DbSet<LyricLine> LyricLines => Set<LyricLine>();
    public DbSet<Blank> Blanks => Set<Blank>();
    public DbSet<Attempt> Attempts => Set<Attempt>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);
        b.Entity<Song>().HasIndex(x => x.Slug).IsUnique();
        b.Entity<Blank>().Property(x => x.Tense).HasConversion<string>();
        b.Entity<Blank>().PrimitiveCollection(x => x.Options); // stored as JSON column
        b.Entity<Attempt>().HasIndex(x => new { x.UserId, x.BlankId });
    }
}
