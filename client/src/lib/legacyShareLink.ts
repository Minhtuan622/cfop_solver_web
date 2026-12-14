/**
 * Liên kết chia sẻ cũ trỏ thẳng vào "/" với tham số khối (?k=…&s=… hoặc ?k=…&f=…).
 * Chỉ những liên kết đó mới chuyển sang bộ giải; tham số lạ khác (ví dụ ?tab= còn sót từ
 * trang trước) không được kéo người dùng khỏi trang chủ.
 */
export function isLegacyShareSearch(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.has("k") && (params.has("s") || params.has("f"));
}
