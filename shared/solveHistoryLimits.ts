/**
 * Giới hạn lịch sử lượt giải, dùng chung cho trình duyệt và máy chủ.
 * Bộ nhớ trình duyệt (localStorage) chỉ chứa được khoảng 5 MB cho cả trang, mỗi lượt giải khoảng 300 byte,
 * nên giữ tối đa 10.000 lượt gần nhất (bằng mức nhập từ csTimer).
 */
export const SOLVE_HISTORY_LIMIT = 10_000;
/** Số lượt đã xoá được nhớ lại để thiết bị khác cũng xoá theo khi đồng bộ. */
export const SOLVE_TOMBSTONE_LIMIT = SOLVE_HISTORY_LIMIT;
/** Trần kích thước dữ liệu đồng bộ lưu trên máy chủ (byte, UTF-8). Thân yêu cầu tối đa là 4 MB. */
export const CLOUD_STATE_MAX_BYTES = 3_800_000;
/** Bản gửi lên được thu gọn dưới mức này, chừa chỗ cho phần còn lại của trạng thái. */
export const CLOUD_STATE_TARGET_BYTES = 3_500_000;
