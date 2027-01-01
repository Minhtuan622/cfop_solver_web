import {
  conversationAudience,
  countOpenReporters,
  findCompetitionMessage,
  findConversation,
  findSocialAccountForAdmin,
  markReportsAutoHidden,
  reportTargetPreviews,
  setContentHidden,
} from "../db";
import type { ClosedReport, HideableTarget } from "../db/admin";
import type { ReportTargetType } from "../db/social";
import type { ReportResolution } from "../../shared/notifications";
import { publishChatEvent } from "./chatEventBus";
import { publishCompetitionEvent } from "./competitionEventBus";
import { isCommunityAdminAccount } from "./communityAdmin";
import { queueNotification } from "./notifications";

/** Số người khác nhau cùng báo cáo một bài, bình luận hay tin nhắn thì tự ẩn nó, chờ quản trị viên xem. */
export const AUTO_HIDE_REPORTERS = 3;
/** Tài khoản mới tạo chưa đủ chừng này thì báo cáo vẫn ghi nhận nhưng không tính vào việc tự ẩn. */
export const AUTO_HIDE_MIN_ACCOUNT_AGE_MS = 24 * 60 * 60 * 1000;

export function isHideableTarget(targetType: ReportTargetType): targetType is HideableTarget {
  return targetType === "post" || targetType === "comment" || targetType === "message" || targetType === "algorithm" || targetType === "roomMessage" || targetType === "dailyComment";
}

/** Ẩn hay hiện lại một thứ; với tin nhắn thì báo cho những ai đang mở cuộc trò chuyện đó để màn hình cập nhật ngay. */
export async function setHidden(targetType: HideableTarget, targetId: number, hidden: boolean) {
  await setContentHidden(targetType, targetId, hidden);
  if (targetType === "roomMessage") {
    const message = await findCompetitionMessage(targetId);
    if (message) publishCompetitionEvent(message.roomId, "message");
    return;
  }
  if (targetType !== "message") return;
  const conversationId = (await reportTargetPreviews([{ targetType, targetId }]))(targetType, targetId).conversationId;
  const conversation = conversationId ? await findConversation(conversationId) : null;
  if (conversation) publishChatEvent(await conversationAudience(conversation), "message", conversation.id);
}

/**
 * Gọi sau mỗi báo cáo mới. Đủ AUTO_HIDE_REPORTERS người (tài khoản không quá mới) cùng báo cáo thì ẩn ngay,
 * báo cáo vẫn để mở cho quản trị viên quyết định. Nội dung của quản trị viên thì không tự ẩn.
 */
export async function autoHideIfReported(targetType: ReportTargetType, targetId: number, now = Date.now()) {
  if (!isHideableTarget(targetType)) return false;
  const reporters = await countOpenReporters(targetType, targetId, new Date(now - AUTO_HIDE_MIN_ACCOUNT_AGE_MS));
  if (reporters < AUTO_HIDE_REPORTERS) return false;
  const preview = (await reportTargetPreviews([{ targetType, targetId }]))(targetType, targetId);
  if (preview.gone || preview.hiddenAt) return false;
  if (preview.author) {
    const author = await findSocialAccountForAdmin(preview.author.id);
    if (author && (await isCommunityAdminAccount({ id: author.id, email: author.email }))) return false;
  }
  await setHidden(targetType, targetId, true);
  await markReportsAutoHidden(targetType, targetId);
  return true;
}

/** Báo cho từng người đã báo cáo rằng quản trị viên đã xem xong; mỗi báo cáo một dòng trong chuông. */
export function notifyReporters(
  closed: readonly ClosedReport[],
  adminId: number,
  report: { targetType: ReportTargetType; resolution: ReportResolution; snippet: string },
) {
  for (const row of closed) {
    if (row.reporterId === null || row.reporterId === adminId) continue;
    queueNotification({
      kind: "report_done",
      actorId: adminId,
      recipients: [row.reporterId],
      refId: row.id,
      snippet: report.snippet,
      ref: { report: { targetType: report.targetType, resolution: report.resolution } },
    });
  }
}
