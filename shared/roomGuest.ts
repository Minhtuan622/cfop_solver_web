export const GUEST_NICKNAME_MIN = 2;
export const GUEST_NICKNAME_MAX = 24;

/** Gộp khoảng trắng, bỏ ký tự điều khiển và ký tự vô hình (dùng để giả tên người khác). */
export function cleanNickname(value: string) {
  return value.normalize("NFC").replace(/[\p{Cc}\p{Cf}]/gu, "").replace(/\s+/g, " ").trim();
}

const comparable = (value: string) =>
  cleanNickname(value).normalize("NFD").replace(/\p{M}/gu, "").replace(/[\u0111\u0110]/g, "d").toLowerCase();

/** "Tuấn" và "tuan" là cùng một tên: khách không được trùng tên người đang ở trong phòng. */
export const sameNickname = (left: string, right: string) => comparable(left) === comparable(right);
