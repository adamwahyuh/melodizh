using Microsoft.AspNetCore.Identity;

namespace Melodizh.Api.Data;

// Students are created by a teacher (kids can't register themselves); teachers are seeded from appsettings.
public class AppUser : IdentityUser
{
    public string FullName { get; set; } = "";
    public int? ClassroomId { get; set; }
    public Classroom? Classroom { get; set; }
    public string? Avatar { get; set; } // file name in Data/avatars, null = show the initial
    public string? Mood { get; set; } // one of MeController.Moods, null = none
    public bool ProfileSetUp { get; set; } // false until the first profile save; students must pick a photo + mood first
    public int CurrentStreak { get; set; } // correct answers in a row, across songs; any wrong answer resets it (BlanksController.Answer)
    public int BestStreak { get; set; } // highest CurrentStreak ever
    // public numeric id shown on the profile; random so it doesn't reveal how many accounts exist
    // shortcut: a collision (unique index) fails that one account creation, fine for a few thousand users; retry on DbUpdateException if it grows
    public long Uid { get; set; } = Random.Shared.NextInt64(10_000_000, 100_000_000);
    public DateOnly? BirthDate { get; set; } // students must fill it (and Gender) before playing, see MeResponse.ProfileSetUp
    public string? Gender { get; set; } // "male" | "female" (MeController.Genders)
    public string? School { get; set; }
}

// A friend request between two students (Accepted = false) or, once accepted, a friendship. One row per pair.
public class Friendship
{
    public int Id { get; set; }
    public string RequesterId { get; set; } = "";
    public AppUser Requester { get; set; } = null!;
    public string AddresseeId { get; set; } = "";
    public AppUser Addressee { get; set; } = null!;
    public bool Accepted { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

// Posted by a teacher to every class (AllClasses) or only to the classes in Classrooms.
public class Announcement
{
    public int Id { get; set; }
    public string Title { get; set; } = "";
    public string Body { get; set; } = "";
    public string AuthorId { get; set; } = "";
    public AppUser Author { get; set; } = null!;
    // explicit flag, not "no classes": deleting the only target class must not make it visible to everyone
    public bool AllClasses { get; set; }
    public List<Classroom> Classrooms { get; set; } = [];
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

// Who has seen an announcement; LastSeenAt moves forward every time the student opens the list again.
public class AnnouncementView
{
    public int AnnouncementId { get; set; }
    public Announcement Announcement { get; set; } = null!;
    public string UserId { get; set; } = "";
    public AppUser User { get; set; } = null!;
    public DateTime LastSeenAt { get; set; } = DateTime.UtcNow;
}

public class Classroom
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public List<AppUser> Students { get; set; } = [];
}

public enum Tense { SimplePresent, SimplePast, PresentPerfect, PresentContinuous, PastContinuous, SimpleFuture }

public class Song
{
    public int Id { get; set; }
    public string Slug { get; set; } = ""; // = JSON file name in Data/songs, the stable key for re-imports
    public string Title { get; set; } = "";
    public string Artist { get; set; } = "";
    public string YoutubeId { get; set; } = "";
    public DateTime? DeletedAt { get; set; } // soft delete: hidden everywhere (AppDb query filter), kids' attempts and points stay
    public string Category { get; set; } = ""; // comma-separated, e.g. "Pop,Movie" (tidied by SongImporter); students filter the song list by it
    public List<LyricLine> Lines { get; set; } = [];
}

public class LyricLine
{
    public int Id { get; set; }
    public int SongId { get; set; }
    public Song Song { get; set; } = null!;
    public int Order { get; set; }
    public int StartTimeMs { get; set; }
    public string Text { get; set; } = "";
    public Blank? Blank { get; set; }
}

public class Blank
{
    public int Id { get; set; }
    public int LyricLineId { get; set; }
    public LyricLine Line { get; set; } = null!;
    public int WordIndex { get; set; }
    public int TimeMs { get; set; } // when the blank word is sung; the question shows a bit before it
    public string Answer { get; set; } = "";
    public Tense Tense { get; set; }
    public List<string> Options { get; set; } = [];
}

public class Attempt
{
    public int Id { get; set; }
    public string UserId { get; set; } = "";
    public AppUser User { get; set; } = null!;
    public int BlankId { get; set; }
    public Blank Blank { get; set; } = null!;
    public string GivenAnswer { get; set; } = "";
    public bool IsCorrect { get; set; }
    public int Points { get; set; } // see BlanksController.Answer for when an answer earns points
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

// Recorded when a kid plays a song to the end; after that the song's answers earn no more points.
public class SongCompletion
{
    public string UserId { get; set; } = "";
    public AppUser User { get; set; } = null!;
    public int SongId { get; set; }
    public Song Song { get; set; } = null!;
    public DateTime CompletedAt { get; set; } = DateTime.UtcNow;
}
