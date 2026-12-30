import type { Dictionary } from "./index";

export const commonWords: Dictionary = {
  "common.close": ["Đóng", "Close"],
  "common.offlineTitle": ["Đang mất mạng", "You're offline"],
  "common.offlineDetail": ["Có mạng lại sẽ tự tải tiếp.", "This loads when you reconnect."],
  "common.retry": ["Thử lại", "Try again"],
  "common.stale": ["Chưa cập nhật được, đang hiện dữ liệu tải lần trước.", "Could not refresh. Showing what was loaded before."],
  "common.saveFileFailed": ["Không lưu được file. Bạn thử lại hoặc mở web trên trình duyệt.", "Couldn't save the file. Try again or open the website in your browser."],
  "common.cancel": ["Hủy", "Cancel"],
  "common.loading": ["Đang tải…", "Loading…"],
  "common.refreshing": ["Đang cập nhật", "Refreshing"],
  "common.loadingModel": ["Đang tải mô hình {model}…", "Loading {model} model…"],
  "common.diagramSource": ["Sơ đồ:", "Diagrams:"],
  "common.cubeNet": ["Hình trải của khối", "Cube net"],
  "common.search": ["Tìm kiếm", "Search"],
  "common.clearSearch": ["Xóa nội dung tìm", "Clear search"],
  "common.filters": ["Bộ lọc", "Filters"],
  "common.filtersActive": ["{label}, {count} điều kiện đang bật", "{label}, {count} active"],
  "common.resetFilters": ["Đặt lại bộ lọc", "Reset filters"],
  "options.title": ["Tùy chọn", "Options"],
  "options.layout": ["Giao diện trang", "Page layout"],
  "options.layoutHint": ["Ẩn, hiện và sắp xếp các khối", "Show, hide and reorder blocks"],

  "common.error.offline": ["Đang mất mạng. Có mạng lại rồi hãy thử lại.", "You're offline. Try again once you're back online."],
  "common.error.unknown": ["Không thể hoàn tất. Hãy thử lại.", "Something went wrong. Please try again."],
  "common.error.server": [
    "Máy chủ đang gặp sự cố. Vui lòng thử lại sau ít phút.",
    "The server hit a problem. Please try again in a moment.",
  ],
  "common.error.internal": [
    "Có lỗi xảy ra, vui lòng thử lại.",
    "An error occurred. Please try again.",
  ],
  "common.error.invalidData": ["Dữ liệu không hợp lệ:", "Invalid details:"],
  "common.error.payloadTooLarge": [
    "Dữ liệu gửi lên quá lớn.",
    "The details you are sending are too large.",
  ],
  "common.error.notFound": ["Không tìm thấy.", "Not found."],
  "common.error.appNotBuilt": ["Chưa xây dựng ứng dụng, chạy pnpm build.", "The app has not been built yet, run pnpm build."],
  "common.error.passwordTooShort": [
    "Mật khẩu cần ít nhất 10 ký tự.",
    "The password needs at least 10 characters.",
  ],
  "common.error.passwordTooLong": ["Mật khẩu quá dài.", "The password is too long."],
  "common.error.emailInvalid": ["Email không hợp lệ.", "That email address is not valid."],
  "common.error.displayNameTooShort": [
    "Tên hiển thị cần ít nhất 2 ký tự.",
    "The display name needs at least 2 characters.",
  ],
  "common.error.bioTooLong": ["Giới thiệu tối đa 280 ký tự.", "The bio holds at most 280 characters."],
  "common.error.goalTooSmall": ["Mục tiêu cần ít nhất 1 giây.", "The goal needs to be at least 1 second."],
  "common.error.goalTooLarge": ["Mục tiêu tối đa 60 phút.", "The goal holds at most 60 minutes."],
  "common.error.roomNameTooShort": [
    "Tên phòng cần ít nhất 2 ký tự.",
    "The room name needs at least 2 characters.",
  ],
  "common.error.messageEmpty": ["Tin nhắn không được để trống.", "The message cannot be empty."],
  "common.error.messageTooLong": ["Tin nhắn tối đa 500 ký tự.", "The message holds at most 500 characters."],
  "common.error.removalReasonTooShort": [
    "Hãy nêu lý do loại người xem (ít nhất 3 ký tự).",
    "Give a reason for removing the spectator (at least 3 characters).",
  ],
  "common.error.removalReasonTooLong": ["Lý do tối đa 280 ký tự.", "The reason holds at most 280 characters."],
  "common.error.dateFormat": ["Ngày phải theo YYYY-MM-DD.", "The date must use the YYYY-MM-DD format."],
  "common.error.dateRange": [
    "Ngày kết thúc phải sau ngày bắt đầu.",
    "The end date must come after the start date.",
  ],
  "common.error.solveTooFast": [
    "Thời gian giải quá ngắn để có thể thật. Nếu lỡ tay bấm dừng, chọn DNF rồi nộp.",
    "The solve time is too short to be genuine. If you stopped by mistake, pick DNF and submit.",
  ],
  "cloud.errorConflict": [
    "Trạng thái đám mây đã được cập nhật ở thiết bị khác. Hãy tải lại và đồng bộ lại.",
    "Cloud state was updated on another device. Please reload and sync again.",
  ],
};
