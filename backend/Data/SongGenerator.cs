using System.ComponentModel;
using System.Diagnostics;
using System.Text.Json;
using System.Text.RegularExpressions;
using Melodizh.Api.Controllers;
using static Melodizh.Api.Data.SongImporter;

namespace Melodizh.Api.Data;

// Builds a playable song from just title, artist and YouTube id: the lyric lines come from the video's English
// captions (yt-dlp), and a verb is blanked out on every line that has a usable one. Times can be fixed later
// in the teacher sync tool. The server needs yt-dlp and node (yt-dlp's JS runtime for YouTube) on the PATH.
public static partial class SongGenerator
{
    // base, -s, past, past participle ("-" = same as past), -ing. Verbs whose forms collide (put, hit, read...)
    // and auxiliaries (have, do) are left out on purpose: they make ambiguous questions.
    const string VerbList = """
        go goes went gone going|come comes came - coming|see sees saw seen seeing|say says said - saying
        tell tells told - telling|know knows knew known knowing|think thinks thought - thinking|get gets got - getting
        make makes made - making|take takes took taken taking|leave leaves left - leaving|feel feels felt - feeling
        find finds found - finding|give gives gave given giving|keep keeps kept - keeping|lose loses lost - losing
        meet meets met - meeting|run runs ran run running|sit sits sat - sitting|stand stands stood - standing
        wear wears wore worn wearing|write writes wrote written writing|break breaks broke broken breaking
        fall falls fell fallen falling|hear hears heard - hearing|drive drives drove driven driving|sing sings sang sung singing
        fly flies flew flown flying|forget forgets forgot forgotten forgetting|begin begins began begun beginning
        wake wakes woke woken waking|hold holds held - holding|buy buys bought - buying|bring brings brought - bringing
        catch catches caught - catching|sleep sleeps slept - sleeping|speak speaks spoke spoken speaking
        shake shakes shook shaken shaking|swear swears swore sworn swearing|throw throws threw thrown throwing
        drink drinks drank drunk drinking|eat eats ate eaten eating|grow grows grew grown growing|ride rides rode ridden riding
        win wins won - winning|fight fights fought - fighting|mean means meant - meaning|spend spends spent - spending
        love loves loved - loving|like likes liked - liking|want wants wanted - wanting|need needs needed - needing
        try tries tried - trying|cry cries cried - crying|play plays played - playing|look looks looked - looking
        walk walks walked - walking|talk talks talked - talking|wait waits waited - waiting|start starts started - starting
        stop stops stopped - stopping|change changes changed - changing|hope hopes hoped - hoping|smile smiles smiled - smiling
        laugh laughs laughed - laughing|kiss kisses kissed - kissing|miss misses missed - missing|stay stays stayed - staying
        ask asks asked - asking|wish wishes wished - wishing|live lives lived - living|die dies died - dying
        remember remembers remembered - remembering|open opens opened - opening|close closes closed - closing
        turn turns turned - turning|call calls called - calling|dream dreams dreamed - dreaming|believe believes believed - believing
        care cares cared - caring|move moves moved - moving|watch watches watched - watching|touch touches touched - touching
        scream screams screamed - screaming|wonder wonders wondered - wondering|pretend pretends pretended - pretending
        belong belongs belonged - belonging|dance dances danced - dancing|shine shines shined - shining
        """;

    record Verb(string Base, string S, string Past, string Pp, string Ing);

    // word -> (verb, form); the first form wins when two are spelled the same ("run" is base, not pp)
    static readonly Dictionary<string, (Verb Verb, string Form)> FormOf = BuildForms();

    static Dictionary<string, (Verb, string)> BuildForms()
    {
        var map = new Dictionary<string, (Verb, string)>();
        foreach (var entry in VerbList.Split(['|', '\n'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var f = entry.Split(' ');
            var v = new Verb(f[0], f[1], f[2], f[3] == "-" ? f[2] : f[3], f[4]);
            foreach (var (word, form) in new[] { (v.Base, "base"), (v.S, "s"), (v.Past, "past"), (v.Pp, "pp"), (v.Ing, "ing") })
                map.TryAdd(word, (v, form));
        }
        return map;
    }

    static readonly HashSet<string> Pronouns = ["i", "you", "we", "they"];
    static readonly HashSet<string> BeNow = ["am", "is", "are", "i'm", "you're", "we're", "they're", "he's", "she's", "it's"];
    static readonly HashSet<string> BePast = ["was", "were"];
    static readonly HashSet<string> BeAny = [.. BeNow, .. BePast, "be", "been", "being", "get", "got"];
    static readonly HashSet<string> Have = ["have", "has", "i've", "you've", "we've", "they've"];
    static readonly HashSet<string> Will = ["will", "i'll", "you'll", "we'll", "they'll", "he'll", "she'll", "it'll"];

    static string Norm(string w) => WordCore(w).ToLowerInvariant().Replace('’', '\'');

    // Picks the verb to blank out in a lyric line, with its tense and answer options (lower case), or null.
    internal static BlankFile? PickBlank(string text)
    {
        var words = text.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        for (var i = 1; i < words.Length; i++)
        {
            string w = Norm(words[i]), prev = Norm(words[i - 1]);
            if (!Letters().IsMatch(w)) continue;
            var nextIsIng = i + 1 < words.Length && FormOf.TryGetValue(Norm(words[i + 1]), out var next) && next.Form == "ing";
            Tense? tense = null;
            if (BePast.Contains(w) && !BeAny.Contains(prev) && !Will.Contains(prev) && !nextIsIng) tense = Tense.SimplePast; // "was walking": blank the -ing
            else if (FormOf.TryGetValue(w, out var f))
                tense = f.Form switch
                {
                    "ing" when BeNow.Contains(prev) => Tense.PresentContinuous,
                    "ing" when BePast.Contains(prev) => Tense.PastContinuous,
                    "pp" or "past" when Have.Contains(prev) => Tense.PresentPerfect,
                    "past" when !BeAny.Contains(prev) && !Will.Contains(prev) => Tense.SimplePast,
                    "base" when Will.Contains(prev) => Tense.SimpleFuture,
                    "base" when Pronouns.Contains(prev) => Tense.SimplePresent,
                    "s" => Tense.SimplePresent,
                    _ => null,
                };
            if (tense is not { } t) continue;
            var v = FormOf.GetValueOrDefault(w).Verb;
            List<string> options = BePast.Contains(w) ? ["am", "is", "was", "were"]
                : t == Tense.PresentPerfect && v.Pp != v.Past ? [v.Base, v.Past, v.Pp, v.Ing]
                : [v.Base, v.S, v.Past, v.Ing];
            return new BlankFile(i, null, w, t, options);
        }
        return null;
    }

    // When captions have no per-word times: guess when the blank word is sung from how far into the line it is.
    // shortcut: assumes an even pace, capped at ~400ms/word so a line before a long instrumental isn't stretched; fix in the sync tool.
    static int EstimateAt(int t, string text, int word, int? nextT)
    {
        var words = text.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var span = Math.Min((long)(nextT ?? int.MaxValue) - t, words.Length * 400);
        var before = string.Join(' ', words.Take(word)).Length;
        return (int)Math.Round(t + (double)span * before / text.Length, MidpointRounding.AwayFromZero);
    }

    record Caption(int TStartMs, List<Seg>? Segs);
    record Seg(string? Utf8, int? TOffsetMs);
    record Captions(List<Caption>? Events);

    internal static async Task<SongFile> Generate(string title, string artist, string youtubeId, string? category)
    {
        var dir = Directory.CreateTempSubdirectory("melodizh-");
        try
        {
            await YtDlp(dir.FullName, youtubeId);
            var files = dir.GetFiles("*.json3").OrderBy(f => f.Name, StringComparer.Ordinal).ToList(); // first manual track by name, like the old script
            async Task<List<Caption>?> Read(FileInfo? f)
            {
                if (f is null) return null;
                await using var stream = f.OpenRead();
                return (await JsonSerializer.DeserializeAsync<Captions>(stream, JsonSerializerOptions.Web))?.Events ?? [];
            }
            // manual captions (en, en-US, en-<id>...) have the right lyrics; auto-captions (en-orig) are often misheard but carry per-word times
            var auto = await Read(files.FirstOrDefault(f => f.Name == "sub.en-orig.json3"));
            var events = await Read(files.FirstOrDefault(f => f.Name != "sub.en-orig.json3")) ?? auto
                ?? throw new ApiException("Video ini tidak punya teks (captions) bahasa Inggris, jadi liriknya tidak bisa diambil.");

            var lines = events
                .Select(e => (T: e.TStartMs, Text: Clean(string.Join(' ', (e.Segs ?? []).Select(s => s.Utf8)))))
                .Where(l => l.Text != "" && !Bracketed().IsMatch(l.Text)) // [Music], (Applause)
                .OrderBy(l => l.T) // the importer needs ascending times
                .ToList();
            var words = (auto ?? []).SelectMany(e => (e.Segs ?? []).Select(s => (W: TrimWord(s.Utf8 ?? ""), Ms: e.TStartMs + (s.TOffsetMs ?? 0)))).ToList();

            var seen = new HashSet<string>(); // choruses are asked once
            var result = lines.Select((l, i) =>
            {
                int? nextT = i + 1 < lines.Count ? lines[i + 1].T : null;
                // captions sometimes give two lines the same start: a zero-length line can't hold a blank
                if (!seen.Add(l.Text.ToLowerInvariant()) || nextT <= l.T || PickBlank(l.Text) is not { } b) return new LineFile(l.T, l.Text, null);
                var hit = words.FirstOrDefault(x => x.W == b.Answer && x.Ms >= l.T && x.Ms < (nextT ?? int.MaxValue));
                return new LineFile(l.T, l.Text, b with { At = hit.W is null ? EstimateAt(l.T, l.Text, b.Word, nextT) : hit.Ms });
            }).ToList();
            return new SongFile(title, artist, youtubeId, category, result);
        }
        finally { dir.Delete(true); }
    }

    static async Task YtDlp(string dir, string youtubeId)
    {
        var psi = new ProcessStartInfo("yt-dlp") { RedirectStandardError = true, RedirectStandardOutput = true };
        // en-<11 char id> = named manual track; plain "en.*" would also pull every machine translation and get rate limited (429)
        foreach (var a in new[] { "--js-runtimes", "node", "--skip-download", "--write-subs", "--write-auto-subs", "--quiet", "--no-warnings",
                     "--sleep-subtitles", "2", "--sub-langs", "en,en-US,en-GB,en-orig,en-.{11}", "--sub-format", "json3",
                     "-o", Path.Combine(dir, "sub"), "--", youtubeId })
            psi.ArgumentList.Add(a);
        Process p;
        try { p = Process.Start(psi)!; }
        catch (Win32Exception) { throw new ApiException("yt-dlp belum terpasang di server.", 503); }
        using var timeout = new CancellationTokenSource(TimeSpan.FromMinutes(2));
        var stderr = p.StandardError.ReadToEndAsync(timeout.Token);
        _ = p.StandardOutput.ReadToEndAsync(timeout.Token);
        try { await p.WaitForExitAsync(timeout.Token); }
        catch (OperationCanceledException) { p.Kill(true); throw new ApiException("YouTube terlalu lama menjawab. Coba lagi nanti.", 504); }
        if (p.ExitCode != 0)
            throw new ApiException($"Gagal mengambil teks lagu dari YouTube. Coba lagi nanti. ({(await stderr).Trim().Split('\n')[^1]})", 502);
    }

    static string Clean(string s) => Spaces().Replace(s.Replace("♪", ""), " ").Trim();

    static string TrimWord(string w) => Edges().Replace(w.ToLowerInvariant().Replace('’', '\''), "");

    // "Anti-Hero" -> "anti-hero"; the file name is the song's slug
    public static string Slug(string title) => NonSlug().Replace(title.ToLowerInvariant(), "-").Trim('-');

    // accepts a bare id or any youtube.com / youtu.be link
    public static string? YoutubeId(string input) => VideoId().Match(input.Trim()) is { Success: true } m ? m.Groups[1].Value : null;

    [GeneratedRegex("^[a-z]+$")] private static partial Regex Letters();
    [GeneratedRegex(@"^[\[(].*[\])]$")] private static partial Regex Bracketed();
    [GeneratedRegex(@"\s+")] private static partial Regex Spaces();
    [GeneratedRegex("^[^a-z']+|[^a-z']+$")] private static partial Regex Edges();
    [GeneratedRegex("[^a-z0-9]+")] private static partial Regex NonSlug();
    [GeneratedRegex(@"^(?:(?:https?://)?(?:(?:www\.|m\.|music\.)?youtube\.com/(?:watch\?(?:.*&)?v=|shorts/|embed/|live/)|youtu\.be/))?([A-Za-z0-9_-]{11})(?:$|[?&#/])")]
    private static partial Regex VideoId();
}
