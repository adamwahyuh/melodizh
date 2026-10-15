namespace Melodizh.Api.Dtos.Requests;

// One line start per lyric line; WordTimesMs[i] is the blank's time on line i (null = no blank / keep).
public record TimingsRequest(int[]? TimesMs, int?[]? WordTimesMs);
