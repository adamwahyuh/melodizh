namespace Melodizh.Api.Dtos.Responses;

public record FriendUser(string Id, string FullName, string? Avatar, string? ClassName, int Points, int BestStreak);

// Id = the request's id, used to accept or reject it.
public record FriendRequestItem(int Id, FriendUser User);

public record FriendsResponse(List<FriendUser> Friends, List<FriendRequestItem> Incoming, List<FriendRequestItem> Outgoing);

// Status (from the viewer's side): "none", "friends", "outgoing" (I asked), "incoming" (they asked; RequestId to accept/reject)
public record FriendStatus(string Status, int? RequestId);

public record FriendSearchItem(FriendUser User, FriendStatus Friendship);
