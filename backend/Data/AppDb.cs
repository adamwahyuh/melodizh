using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Melodizh.Api.Data;

public class AppDb(DbContextOptions<AppDb> options) : IdentityDbContext<AppUser>(options)
{
    public DbSet<Song> Songs => Set<Song>();
    public DbSet<LyricLine> LyricLines => Set<LyricLine>();
    public DbSet<Blank> Blanks => Set<Blank>();
    public DbSet<Attempt> Attempts => Set<Attempt>();
    public DbSet<Classroom> Classrooms => Set<Classroom>();
    public DbSet<SongCompletion> SongCompletions => Set<SongCompletion>();
    public DbSet<Friendship> Friendships => Set<Friendship>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);
        b.Entity<Song>().HasIndex(x => x.Slug).IsUnique();
        b.Entity<Blank>().Property(x => x.Tense).HasConversion<string>();
        b.Entity<Blank>().PrimitiveCollection(x => x.Options); // stored as JSON column
        b.Entity<Attempt>().HasIndex(x => new { x.UserId, x.BlankId });
        b.Entity<SongCompletion>().HasKey(x => new { x.UserId, x.SongId });
        b.Entity<Classroom>().HasIndex(x => x.Name).IsUnique();
        b.Entity<Classroom>().Property(x => x.Name).UseCollation("NOCASE"); // "Kelas 1A" == "kelas 1a"
        // deleting a class keeps its students, they just become "tanpa kelas"
        b.Entity<AppUser>().HasIndex(x => x.Uid).IsUnique();
        b.Entity<AppUser>().HasOne(x => x.Classroom).WithMany(x => x.Students).OnDelete(DeleteBehavior.SetNull);
        // deleting a student removes their friendships and requests
        b.Entity<Friendship>().HasOne(x => x.Requester).WithMany().HasForeignKey(x => x.RequesterId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Friendship>().HasOne(x => x.Addressee).WithMany().HasForeignKey(x => x.AddresseeId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Friendship>().HasIndex(x => new { x.RequesterId, x.AddresseeId }).IsUnique();
        b.Entity<Friendship>().HasIndex(x => x.AddresseeId);
    }
}
