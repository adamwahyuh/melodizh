namespace Melodizh.Api.Dtos.Requests;

// One line start per lyric line; WordTimesMs[i] is the blank's time on line i (null = no blank / keep).
public record TimingsRequest(int[]? TimesMs, int?[]? WordTimesMs);

// YoutubeId may also be a full youtube.com / youtu.be link; Category is comma-separated ("Pop, Movie").
public record CreateSongRequest(string? Title, string? Artist, string? YoutubeId, string? Category);
public record UpdateSongRequest(string? Title, string? Artist, string? Category);
