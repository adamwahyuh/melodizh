using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;

namespace Melodizh.Api.Data;

// Data/songs/*.json is the source of truth for songs. Import upserts by slug (file name) and
// updates lines/blanks in place, so kids' existing attempts survive edits to timings or lyrics.
public static class SongImporter
{
    record SongFile(string Title, string Artist, string YoutubeId, string? Category, List<LineFile> Lines);
    record LineFile(int T, string Text, BlankFile? Blank);
    record BlankFile(int Word, int? At, string Answer, Tense Tense, List<string> Options);

    static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    static readonly char[] Punct = [',', '.', '!', '?', ';', ':', '"'];

    public static string WordCore(string word) => word.Trim(Punct);

    // "where have you been?" + index 3 -> "where have you ___?" (keeps punctuation and word count)
    public static string MaskWord(string text, int wordIndex)
    {
        var words = text.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var w = words[wordIndex];
        var core = WordCore(w);
        var start = w.IndexOf(core, StringComparison.Ordinal);
        words[wordIndex] = w[..start] + "___" + w[(start + core.Length)..];
        return string.Join(' ', words);
    }

    public static string SongsDir(string contentRoot) => Path.Combine(contentRoot, "Data", "songs");

    public static async Task ImportAll(AppDb db, string dir)
    {
        foreach (var path in Directory.GetFiles(dir, "*.json")) await Import(db, path);
    }

    public static async Task Import(AppDb db, string path)
    {
        var f = JsonSerializer.Deserialize<SongFile>(await File.ReadAllTextAsync(path), Json)
            ?? throw new InvalidDataException($"Empty song file: {path}");
        Validate(f, path);

        var slug = Path.GetFileNameWithoutExtension(path);
        var song = await db.Songs.Include(s => s.Lines).ThenInclude(l => l.Blank).FirstOrDefaultAsync(s => s.Slug == slug);
        if (song is null) db.Songs.Add(song = new Song { Slug = slug });
        song.Title = f.Title;
        song.Artist = f.Artist;
        song.YoutubeId = f.YoutubeId;
        // comma-separated, e.g. "Pop, Movie"; stored tidied as "Pop,Movie" so the client can just split on ','
        var categories = (f.Category ?? "").Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries).Distinct();
        song.Category = categories.Any() ? string.Join(',', categories) : "Lainnya";

        var lines = song.Lines.OrderBy(l => l.Order).ToList();
        for (var i = 0; i < f.Lines.Count; i++)
        {
            var src = f.Lines[i];
            if (i >= lines.Count)
            {
                var added = new LyricLine { Order = i };
                song.Lines.Add(added);
                lines.Add(added);
            }
            var line = lines[i];
            line.StartTimeMs = src.T;
            line.Text = src.Text;
            if (src.Blank is null) { line.Blank = null; continue; }
            line.Blank ??= new Blank();
            line.Blank.WordIndex = src.Blank.Word;
            line.Blank.TimeMs = src.Blank.At ?? src.T;
            line.Blank.Answer = src.Blank.Answer;
            line.Blank.Tense = src.Blank.Tense;
            line.Blank.Options = src.Blank.Options;
        }
        foreach (var extra in lines.Skip(f.Lines.Count)) db.LyricLines.Remove(extra);
        await db.SaveChangesAsync();
    }

    static void Validate(SongFile f, string path)
    {
        if (string.IsNullOrWhiteSpace(f.Title) || string.IsNullOrWhiteSpace(f.YoutubeId) || f.Lines is not { Count: > 0 })
            throw new InvalidDataException($"{path}: title, youtubeId and lines are required");
        for (var i = 0; i < f.Lines.Count; i++)
        {
            var l = f.Lines[i];
            if (l.T < 0 || (i > 0 && l.T < f.Lines[i - 1].T))
                throw new InvalidDataException($"{path}: line {i} time {l.T} must be >= previous line");
            if (l.Blank is not { } b) continue;
            var nextT = i + 1 < f.Lines.Count ? f.Lines[i + 1].T : int.MaxValue;
            if (b.At is { } at && (at < l.T || at >= nextT))
                throw new InvalidDataException($"{path}: blank \"{b.Answer}\" at {at} must be within its line ({l.T}..{nextT})");
            var words = l.Text.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            if (b.Word < 0 || b.Word >= words.Length || !WordCore(words[b.Word]).Equals(b.Answer, StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException($"{path}: word {b.Word} in \"{l.Text}\" is not \"{b.Answer}\"");
            if (!b.Options.Contains(b.Answer) || b.Options.Count < 2)
                throw new InvalidDataException($"{path}: options for \"{b.Answer}\" need 2+ choices including the answer");
        }
    }

    // Rewrites only the line "t" and blank "at" values in the song's JSON file, keeping everything else.
    public static async Task WriteTimings(string path, IReadOnlyList<int> timesMs, IReadOnlyList<int?> wordTimesMs)
    {
        var root = JsonNode.Parse(await File.ReadAllTextAsync(path))!;
        var lines = root["lines"]!.AsArray();
        if (lines.Count != timesMs.Count || lines.Count != wordTimesMs.Count)
            throw new InvalidDataException("timing count does not match line count");
        for (var i = 0; i < lines.Count; i++)
        {
            lines[i]!["t"] = timesMs[i];
            if (lines[i]!["blank"] is JsonObject blank && wordTimesMs[i] is { } at) blank["at"] = at;
        }
        await File.WriteAllTextAsync(path, root.ToJsonString(new JsonSerializerOptions
        {
            WriteIndented = true, Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping
        }) + "\n");
    }
}
