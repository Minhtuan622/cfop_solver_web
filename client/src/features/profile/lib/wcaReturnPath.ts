const KEY = "cfop-wca-return";

/** WCA đưa người dùng về Hồ sơ; nhớ trang đang đứng (vd link mời vào phòng) để quay lại đó. */
export function rememberWcaReturnPath() {
  sessionStorage.setItem(KEY, window.location.pathname + window.location.search);
}

/** Lấy một lần rồi xóa; chỉ nhận đường dẫn nội bộ. */
export function takeWcaReturnPath() {
  const path = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  return path && /^\/(?![\/\\])/.test(path) && !path.startsWith("/profile") ? path : null;
}
