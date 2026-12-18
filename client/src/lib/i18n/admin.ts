import type { Dictionary } from "./index";

export const adminWords: Dictionary = {
  "admin.title": ["Quản trị cộng đồng", "Community admin"],
  "admin.description": ["Xem báo cáo, ẩn nội dung vi phạm và khoá tài khoản.", "Review reports, hide content and lock accounts."],
  "admin.loading": ["Đang tải", "Loading"],
  "admin.forbidden.title": ["Trang này dành cho quản trị viên", "This page is for admins"],
  "admin.forbidden.detail": [
    "Tài khoản của bạn không có quyền quản trị cộng đồng.",
    "Your account can't manage the community.",
  ],
  "admin.tabs": ["Mục quản trị", "Admin sections"],
  "admin.tab.open": ["Đang chờ", "Waiting"],
  "admin.tab.resolved": ["Đã xử lý", "Handled"],
  "admin.tab.locked": ["Tài khoản bị khoá", "Locked accounts"],

  "admin.empty.open": ["Không có báo cáo nào đang chờ.", "No reports are waiting."],
  "admin.empty.resolved": ["Chưa xử lý báo cáo nào.", "No reports handled yet."],
  "admin.empty.locked": ["Không có tài khoản nào bị khoá.", "No accounts are locked."],

  "admin.target.account": ["Tài khoản", "Account"],
  "admin.target.post": ["Bài viết", "Post"],
  "admin.target.comment": ["Bình luận", "Comment"],
  "admin.target.group": ["Nhóm", "Group"],
  "admin.target.message": ["Tin nhắn", "Message"],
  "admin.reportedBy": ["{name} báo cáo", "Reported by {name}"],
  "admin.reportedByGone": ["Người báo cáo đã xoá tài khoản", "The reporter deleted their account"],
  "admin.gone": ["Nội dung này đã bị xoá.", "This content was deleted."],
  "admin.hiddenBadge": ["Đã ẩn", "Hidden"],
  "admin.lockedBadge": ["Đang bị khoá", "Locked"],
  "admin.noText": ["Không có lời nhắn.", "No text."],
  "admin.chatGroup": ["Trong chat nhóm {name}", "In the {name} group chat"],
  "admin.chatDirect": ["Trong chat riêng", "In a private chat"],

  "admin.action.dismiss": ["Bỏ qua", "Dismiss"],
  "admin.action.hide": ["Ẩn nội dung", "Hide content"],
  "admin.action.lock": ["Khoá tài khoản", "Lock account"],
  "admin.action.unhide": ["Hiện lại", "Show again"],
  "admin.action.unlock": ["Mở khoá", "Unlock"],

  "admin.resolution.dismiss": ["Đã bỏ qua", "Dismissed"],
  "admin.resolution.hide": ["Đã ẩn nội dung", "Content hidden"],
  "admin.resolution.lock": ["Đã khoá tài khoản", "Account locked"],

  "admin.lock.title": ["Khoá tài khoản {name}?", "Lock {name}'s account?"],
  "admin.lock.detail": [
    "Người này bị đăng xuất khỏi mọi thiết bị, không đăng nhập lại được, và bài viết, bình luận của họ bị ẩn khỏi cộng đồng. Bạn có thể mở khoá sau.",
    "They are signed out everywhere, can't sign back in, and their posts and comments disappear from the community. You can unlock them later.",
  ],
  "admin.lock.reason": ["Lý do (không bắt buộc)", "Reason (optional)"],
  "admin.lock.reasonPlaceholder": ["Vi phạm quy định cộng đồng", "Broke the community rules"],
  "admin.lock.confirm": ["Khoá tài khoản", "Lock account"],
  "admin.lockedAt": ["Khoá {time}", "Locked {time}"],

  "admin.toast.dismissed": ["Đã bỏ qua báo cáo.", "Report dismissed."],
  "admin.toast.hidden": ["Đã ẩn nội dung.", "Content hidden."],
  "admin.toast.locked": ["Đã khoá tài khoản.", "Account locked."],
  "admin.toast.unhidden": ["Đã hiện lại nội dung.", "Content is visible again."],
  "admin.toast.unlocked": ["Đã mở khoá tài khoản.", "Account unlocked."],

  "admin.error.forbidden": ["Bạn không có quyền vào trang quản trị.", "You don't have access to the admin page."],
  "admin.error.reportMissing": ["Không tìm thấy báo cáo này.", "That report wasn't found."],
  "admin.error.cannotHide": ["Chỉ ẩn được bài viết, bình luận và tin nhắn.", "Only posts, comments and messages can be hidden."],
  "admin.error.noAuthor": ["Không tìm thấy người đứng sau nội dung này.", "Couldn't find who posted this."],
  "admin.error.cannotLockAdmin": ["Không thể khoá tài khoản quản trị.", "Admin accounts can't be locked."],
  "admin.error.reasonTooLong": ["Lý do tối đa 200 ký tự.", "The reason can be at most 200 characters."],
};
