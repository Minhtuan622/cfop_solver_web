// Kiểm ảnh nền người dùng gửi lên trước khi lưu vào MySQL.
//
// Trình duyệt đã thu nhỏ ảnh (cạnh dài tối đa 2560px) và mã hoá thành data URL, nên ở đây
// chỉ nhận ba định dạng raster mà mọi trình duyệt vẽ được. Không nhận SVG hay HTML: ảnh
// được hiện lại trên trang, nên byte đầu file phải khớp đúng định dạng đã khai.

export const BACKGROUND_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

// base64 dài hơn số byte khoảng 4/3, cộng phần đầu "data:image/webp;base64,".
export const BACKGROUND_IMAGE_MAX_DATA_URL_LENGTH = Math.ceil(BACKGROUND_IMAGE_MAX_BYTES / 3) * 4 + 64;

export const BACKGROUND_IMAGE_INVALID_MESSAGE = "Ảnh nền không hợp lệ. Hãy chọn ảnh JPG, PNG hoặc WebP.";
export const BACKGROUND_IMAGE_TOO_LARGE_MESSAGE = "Ảnh nền quá lớn. Hãy chọn ảnh nhỏ hơn.";

export type BackgroundImageMime = "image/webp" | "image/jpeg" | "image/png";

const DATA_URL_PATTERN = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/]+={0,2})$/;

function matchesSignature(mime: BackgroundImageMime, bytes: Buffer): boolean {
  if (mime === "image/jpeg") return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === "image/png")
    return bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return (
    bytes.length > 12 &&
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

export type BackgroundImageCheck =
  | { ok: true; mime: BackgroundImageMime; bytes: number }
  | { ok: false; reason: "invalid" | "tooLarge" };

export function checkBackgroundImage(dataUrl: string): BackgroundImageCheck {
  return checkRasterDataUrl(dataUrl, BACKGROUND_IMAGE_MAX_BYTES);
}

/** Kiểm data URL ảnh raster (webp/jpeg/png) không quá maxBytes; dùng chung cho ảnh nền và avatar. */
export function checkRasterDataUrl(dataUrl: string, maxBytes: number): BackgroundImageCheck {
  if (dataUrl.length > Math.ceil(maxBytes / 3) * 4 + 64) return { ok: false, reason: "tooLarge" };
  const match = DATA_URL_PATTERN.exec(dataUrl);
  if (!match) return { ok: false, reason: "invalid" };
  const mime = match[1] as BackgroundImageMime;
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length > maxBytes) return { ok: false, reason: "tooLarge" };
  if (!matchesSignature(mime, bytes)) return { ok: false, reason: "invalid" };
  return { ok: true, mime, bytes: bytes.length };
}
