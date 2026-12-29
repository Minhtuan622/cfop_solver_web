import type { KeyboardEvent } from "react";

/** Phím đang thuộc về bộ gõ (tiếng Việt, tiếng Nhật…). Safari báo Enter chốt chữ bằng mã 229 dù đã hết ghép. */
export function isImeKey(event: KeyboardEvent): boolean {
  return event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229;
}
