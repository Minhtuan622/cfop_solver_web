/** Thông báo cộng đồng: loại, nhóm bật/tắt và chữ hiển thị dùng chung cho chuông (client) và thông báo đẩy (server). */

export const NOTIFICATION_KINDS = [
  "follow",
  "follow_request",
  "follow_accept",
  "friend_request",
  "friend_accept",
  "like",
  "comment",
  "reply",
  "mention",
  "message",
  "chat_mention",
  "group_invite",
  "room_invite",
  "report_done",
  "post_mention",
  "group_event",
  "event_reminder",
  "event_update",
  "share",
  "daily_beaten",
  "award",
  "prediction",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** Những gì người dùng bật/tắt được. Yêu cầu theo dõi đi chung với theo dõi; đồng ý kết bạn hay cho theo dõi là "accepted". */
export const NOTIFICATION_TOGGLES = ["follow", "friend_request", "accepted", "like", "comment", "mention", "message", "group_invite", "room_invite", "group_event", "report_done", "daily", "award", "prediction"] as const;
export type NotificationToggle = (typeof NOTIFICATION_TOGGLES)[number];

export const NOTIFICATION_LIST_LIMIT = 50;
export const NOTIFICATION_SNIPPET_MAX = 160;

export function isNotificationKind(value: string): value is NotificationKind {
  return (NOTIFICATION_KINDS as readonly string[]).includes(value);
}

export function toggleOf(kind: NotificationKind): NotificationToggle {
  if (kind === "follow_request") return "follow";
  if (kind === "follow_accept" || kind === "friend_accept") return "accepted";
  if (kind === "chat_mention") return "mention";
  if (kind === "reply") return "comment";
  if (kind === "post_mention") return "mention";
  if (kind === "share") return "like";
  if (kind === "event_reminder" || kind === "event_update") return "group_event";
  if (kind === "daily_beaten") return "daily";
  return kind;
}

/** Danh sách loại đã tắt, đọc từ chuỗi lưu trong DB hoặc từ dữ liệu gửi lên; bỏ giá trị lạ và trùng. */
export function parseDisabledToggles(raw: unknown): NotificationToggle[] {
  const list = typeof raw === "string" ? raw.split(",") : Array.isArray(raw) ? raw : [];
  return NOTIFICATION_TOGGLES.filter(toggle => list.includes(toggle));
}

/** Khoá gộp: mọi lượt thích một bài thành một dòng, theo dõi/kết bạn thì mỗi người một dòng. */
export function notificationGroupKey(kind: NotificationKind, actorId: number, refId: number | null) {
  switch (kind) {
    case "like":
    case "comment":
    case "reply":
    case "mention":
    case "post_mention":
    case "share":
    case "message":
    case "chat_mention":
    case "group_invite":
    case "group_event":
    case "event_reminder":
    case "event_update":
    case "room_invite":
    case "report_done":
    case "award":
    case "prediction":
      return `${kind}:${refId ?? 0}`;
    default:
      return `${kind}:${actorId}`;
  }
}

/** Rút gọn chữ trích dẫn (bình luận, tin nhắn) về một dòng. */
export function notificationSnippet(text: string, max = NOTIFICATION_SNIPPET_MAX) {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

export type NotificationItem = {
  id: number;
  kind: NotificationKind;
  count: number;
  snippet: string;
  updatedAt: number;
  read: boolean;
  actor: { id: number; displayName: string; avatarUrl: string };
  /**
   * Bài trong nhóm thì có postGroupId, postAuthorId là người đăng bài (để mở đúng trang có bài khi được nhắc tên);
   * tin nhắn có conversationId, kèm groupName nếu là chat nhóm.
   */
  ref: {
    /** Bài mà thông báo nói tới (thích, bình luận, trả lời, nhắc tên). */
    postId?: number | null;
    postGroupId: number | null;
    postAuthorId?: number | null;
    groupId: number | null;
    /** Buổi tập cụ thể mà thông báo nói tới. */
    eventId?: number | null;
    groupName: string | null;
    roomCode: string | null;
    conversationId: number | null;
    /** Báo cáo của chính người nhận đã được quản trị viên xử lý: báo cáo về thứ gì và kết quả. */
    report?: { targetType: string; resolution: ReportResolution } | null;
  };
};

/** Quản trị viên xử lý báo cáo: bỏ qua (không vi phạm), ẩn nội dung, hay khoá tài khoản. */
export type ReportResolution = "dismiss" | "hide" | "lock";

export function isReportResolution(value: string): value is ReportResolution {
  return value === "dismiss" || value === "hide" || value === "lock";
}

type Locale = "vi" | "en";

/** Keep old group links valid when an exact event is not available. */
export function groupEventHref(groupId: number, eventId?: number | null): string {
  const group = `/community/g/${groupId}`;
  return typeof eventId === "number" && Number.isSafeInteger(eventId) && eventId > 0
    ? `${group}?event=${eventId}` : group;
}

/** Đường dẫn khi bấm vào thông báo. Thông báo về một bài mở thẳng trang riêng của bài đó. */
export function notificationHref(item: Pick<NotificationItem, "kind" | "actor" | "ref">, viewerId: number) {
  switch (item.kind) {
    case "follow_request":
    case "friend_request":
      return "/community/friends";
    case "like":
    case "comment":
    case "reply":
    case "mention":
    case "post_mention":
    case "share":
      if (item.ref.postId) return `/community/p/${item.ref.postId}`;
      if (item.ref.postGroupId) return `/community/g/${item.ref.postGroupId}`;
      return item.kind === "mention" || item.kind === "post_mention" || item.kind === "reply" ? `/community/u/${item.ref.postAuthorId ?? item.actor.id}` : `/community/u/${viewerId}`;
    case "message":
    case "chat_mention":
      return item.ref.conversationId ? `/community/chat/${item.ref.conversationId}` : "/community/messages";
    case "group_invite":
      return item.ref.groupId ? `/community/g/${item.ref.groupId}` : "/community/groups";
    case "group_event":
    case "event_reminder":
    case "event_update":
      return item.ref.groupId ? groupEventHref(item.ref.groupId, item.ref.eventId) : "/community/groups";
    case "room_invite":
      return item.ref.roomCode ? `/rooms/${item.ref.roomCode}` : "/community/friends";
    case "report_done":
      return "/community";
    case "daily_beaten":
      return "/daily";
    case "award":
      return "/awards?tab=hall";
    case "prediction":
      return "/podium?tab=results";
    default:
      return `/community/u/${item.actor.id}`;
  }
}

/** Câu chính của thông báo, luôn mở đầu bằng tên người (trừ khi gộp nhiều tin nhắn nhóm) để chuông in đậm phần tên. */
export function notificationSentence(item: Pick<NotificationItem, "kind" | "count" | "actor" | "ref">, locale: Locale): string {
  const en = locale === "en";
  const name = item.actor.displayName;
  const others = item.count - 1;
  const group = item.ref.groupName ?? "";
  switch (item.kind) {
    case "follow":
      return en ? `${name} started following you.` : `${name} đã bắt đầu theo dõi bạn.`;
    case "follow_request":
      return en ? `${name} wants to follow you.` : `${name} muốn theo dõi bạn.`;
    case "follow_accept":
      return en ? `${name} accepted your follow request.` : `${name} đã đồng ý cho bạn theo dõi.`;
    case "friend_request":
      return en ? `${name} sent you a friend request.` : `${name} đã gửi lời mời kết bạn.`;
    case "friend_accept":
      return en ? `${name} accepted your friend request.` : `${name} đã đồng ý kết bạn với bạn.`;
    case "like":
      if (others > 0) return en ? `${name} and ${others} others liked your post.` : `${name} và ${others} người khác đã thích bài viết của bạn.`;
      return en ? `${name} liked your post.` : `${name} đã thích bài viết của bạn.`;
    case "comment":
      if (others > 0) return en ? `${name} and others left ${item.count} comments on your post.` : `${name} và mọi người đã để lại ${item.count} bình luận về bài viết của bạn.`;
      return en ? `${name} commented on your post.` : `${name} đã bình luận về bài viết của bạn.`;
    case "reply":
      if (others > 0) return en ? `${name} and others replied ${item.count} times to your comment.` : `${name} và mọi người đã trả lời ${item.count} lần bình luận của bạn.`;
      return en ? `${name} replied to your comment.` : `${name} đã trả lời bình luận của bạn.`;
    case "mention":
      if (others > 0) return en ? `${name} and others mentioned you ${item.count} times in comments.` : `${name} và mọi người đã nhắc đến bạn ${item.count} lần trong bình luận.`;
      return en ? `${name} mentioned you in a comment.` : `${name} đã nhắc đến bạn trong một bình luận.`;
    case "share":
      if (others > 0) return en ? `${name} and ${others} others shared your post.` : `${name} và ${others} người khác đã chia sẻ bài viết của bạn.`;
      return en ? `${name} shared your post.` : `${name} đã chia sẻ bài viết của bạn.`;
    case "post_mention":
      return en ? `${name} mentioned you in a post.` : `${name} đã nhắc đến bạn trong một bài viết.`;
    case "message":
      if (item.ref.groupName) {
        if (others > 0) return en ? `${item.count} new messages in ${group}.` : `${item.count} tin nhắn mới trong nhóm ${group}.`;
        return en ? `${name} sent a message in ${group}.` : `${name} đã nhắn trong nhóm ${group}.`;
      }
      if (others > 0) return en ? `${name} sent you ${item.count} messages.` : `${name} đã gửi bạn ${item.count} tin nhắn.`;
      return en ? `${name} sent you a message.` : `${name} đã nhắn tin cho bạn.`;
    case "chat_mention":
      if (others > 0) return en ? `${name} and others mentioned you ${item.count} times in ${group}.` : `${name} và mọi người đã nhắc đến bạn ${item.count} lần trong nhóm ${group}.`;
      return en ? `${name} mentioned you in ${group}.` : `${name} đã nhắc đến bạn trong nhóm ${group}.`;
    case "group_invite":
      return en ? `${name} invited you to join ${group || "a group"}.` : `${name} đã mời bạn vào nhóm ${group || "của họ"}.`;
    case "group_event":
      return en ? `${name} set up a practice session in ${group || "your group"}.` : `${name} đã hẹn một buổi tập mới trong nhóm ${group || "của bạn"}.`;
    case "event_update":
      return en ? `${name} changed the time or place of a session in ${group || "your group"}.` : `${name} đã đổi giờ hoặc địa điểm một buổi tập trong nhóm ${group || "của bạn"}.`;
    case "event_reminder":
      return en ? `A practice session in ${group || "your group"} starts within the hour.` : `Buổi tập của nhóm ${group || "bạn"} sẽ bắt đầu trong vòng một giờ nữa.`;
    case "report_done":
      return reportDoneSentence(item.ref.report ?? null, en);
    case "daily_beaten":
      return en ? `${name} just beat your time in today's Daily challenge.` : `${name} vừa vượt thời gian của bạn ở Thử thách ngày hôm nay.`;
    case "award":
      return en ? "Congratulations, you won a Cubing Award. Open the hall of fame to get your certificate." : "Chúc mừng, bạn đoạt giải Cubing Awards. Mở bảng vinh danh để lấy ảnh chứng nhận.";
    case "prediction":
      return en ? "Your podium guesses have been scored." : "Dự đoán podium của bạn đã được chấm.";
    case "room_invite":
      return en ? `${name} invited you to competition room ${item.ref.roomCode ?? ""}.`.replace(" .", ".") : `${name} đã mời bạn vào phòng thi đấu ${item.ref.roomCode ?? ""}.`.replace(" .", ".");
  }
}

const REPORT_TARGET_VI: Record<string, string> = { account: "tài khoản", post: "bài viết", comment: "bình luận", group: "nhóm", message: "tin nhắn", algorithm: "công thức", roomMessage: "tin nhắn trong phòng thi", dailyComment: "bình luận ở Thử thách ngày" };
const REPORT_TARGET_EN: Record<string, string> = { account: "account", post: "post", comment: "comment", group: "group", message: "message", algorithm: "algorithm", roomMessage: "room message", dailyComment: "Daily Challenge comment" };

/** Câu báo kết quả xử lý báo cáo. Không nêu tên quản trị viên nào đã xử lý. */
function reportDoneSentence(report: { targetType: string; resolution: ReportResolution } | null, en: boolean) {
  const target = en ? REPORT_TARGET_EN[report?.targetType ?? ""] ?? "content" : REPORT_TARGET_VI[report?.targetType ?? ""] ?? "nội dung";
  switch (report?.resolution) {
    case "hide":
      return en ? `Thanks for your report. The ${target} you reported has been removed.` : `Cảm ơn bạn đã báo cáo. ${capitalize(target)} bạn báo cáo đã bị gỡ.`;
    case "lock":
      return en ? "Thanks for your report. The account behind it has been locked." : "Cảm ơn bạn đã báo cáo. Tài khoản vi phạm đã bị khoá.";
    case "dismiss":
      return en ? `We reviewed the ${target} you reported and found no rule broken.` : `Quản trị viên đã xem ${target} bạn báo cáo và thấy không vi phạm quy định.`;
    default:
      return en ? "Your report has been reviewed." : "Báo cáo của bạn đã được xem xét.";
  }
}

function capitalize(text: string) {
  return text.charAt(0).toLocaleUpperCase("vi-VN") + text.slice(1);
}

/** Chữ cho thông báo đẩy: tin nhắn hiện nội dung tin như ứng dụng chat, còn lại là câu chính kèm trích dẫn nếu có. */
export function notificationPushText(item: Pick<NotificationItem, "kind" | "count" | "actor" | "ref" | "snippet">, locale: Locale) {
  if (item.kind === "message") {
    // Tin chỉ có ảnh thì không có chữ để trích, báo là đã gửi ảnh.
    const body = item.snippet || (locale === "en" ? "Sent a photo" : "Đã gửi một ảnh");
    if (item.ref.groupName) return { title: item.ref.groupName, body: `${item.actor.displayName}: ${body}` };
    return { title: item.actor.displayName, body };
  }
  return { title: notificationSentence(item, locale), body: item.snippet };
}
