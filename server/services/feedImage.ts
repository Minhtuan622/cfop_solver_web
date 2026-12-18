import { randomBytes } from "node:crypto";
import { FEED_IMAGE_MAX_BYTES } from "../../shared/feed";
import { checkRasterDataUrl, type BackgroundImageMime } from "./backgroundImage";

export const FEED_IMAGE_INVALID_MESSAGE = "Ảnh đính kèm không hợp lệ. Hãy chọn ảnh JPG, PNG hoặc WebP.";
export const FEED_IMAGE_TOO_LARGE_MESSAGE = "Ảnh đính kèm quá lớn. Hãy chọn ảnh nhỏ hơn.";

export function checkFeedImage(dataUrl: string) {
  return checkRasterDataUrl(dataUrl, FEED_IMAGE_MAX_BYTES);
}

export function decodeFeedImage(dataUrl: string): { mime: BackgroundImageMime; bytes: Buffer } | null {
  const check = checkFeedImage(dataUrl);
  if (!check.ok) return null;
  return { mime: check.mime, bytes: Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64") };
}

/** Mã ngẫu nhiên trong URL ảnh: 24 ký tự base64url, không đoán được. */
export function newFeedImageToken() {
  return randomBytes(18).toString("base64url");
}

export function feedImageUrl(token: string) {
  return `/api/feed-image/${token}`;
}
