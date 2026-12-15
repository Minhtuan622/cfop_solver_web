let cached: boolean | null = null;

/**
 * Máy có tạo được ngữ cảnh WebGL không. Kiểm tra một lần rồi nhớ: máy không có GPU,
 * trình duyệt tắt tăng tốc phần cứng hoặc WebView cũ thì mô hình 3D không dựng được,
 * nên khung xem phải chuyển sang 2D ngay thay vì đứng ở "Đang tải" rồi báo lỗi.
 */
export function supportsWebGL(): boolean {
  if (cached !== null) return cached;
  if (typeof document === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    const context =
      canvas.getContext("webgl2") ??
      canvas.getContext("webgl") ??
      canvas.getContext("experimental-webgl");
    cached = Boolean(context);
    // Trả ngữ cảnh thử lại ngay, trình duyệt chỉ cho giữ một số ngữ cảnh WebGL cùng lúc.
    if (context && "getExtension" in context) {
      (context as WebGLRenderingContext).getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    cached = false;
  }
  return cached;
}

/** Chỉ dùng trong test. */
export function resetWebGLSupportCache(value: boolean | null = null) {
  cached = value;
}
