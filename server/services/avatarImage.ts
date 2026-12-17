import { checkRasterDataUrl, type BackgroundImageMime } from "./backgroundImage";

// Avatar nhỏ hơn nhiều so với ảnh nền: trình duyệt cắt vuông và thu về 384px nên vài chục KB là đủ.
export const AVATAR_IMAGE_MAX_BYTES = 256 * 1024;
export const AVATAR_IMAGE_MAX_DATA_URL_LENGTH = Math.ceil(AVATAR_IMAGE_MAX_BYTES / 3) * 4 + 64;

export const AVATAR_IMAGE_INVALID_MESSAGE = "Ảnh đại diện không hợp lệ. Hãy chọn ảnh JPG, PNG hoặc WebP.";
export const AVATAR_IMAGE_TOO_LARGE_MESSAGE = "Ảnh đại diện quá lớn. Hãy chọn ảnh nhỏ hơn.";

export function checkAvatarImage(dataUrl: string) {
  return checkRasterDataUrl(dataUrl, AVATAR_IMAGE_MAX_BYTES);
}

export function decodeAvatarDataUrl(dataUrl: string): { mime: BackgroundImageMime; bytes: Buffer } | null {
  const check = checkAvatarImage(dataUrl);
  if (!check.ok) return null;
  return { mime: check.mime, bytes: Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64") };
}
