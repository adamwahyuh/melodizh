namespace Melodizh.Api.Dtos.Responses;

// ClassNames empty = all classes. Students get IsNew (not seen before this request); teachers get SeenCount / TargetCount.
public record AnnouncementItem(int Id, string Title, string Body, string AuthorName, DateTime CreatedAt, List<string> ClassNames,
    bool? IsNew, int? SeenCount, int? TargetCount);

// Every student the announcement is for, plus anyone who saw it before moving class; LastSeenAt null = not seen yet.
public record AnnouncementViewer(string Id, string FullName, string? Avatar, string? ClassName, DateTime? LastSeenAt);
