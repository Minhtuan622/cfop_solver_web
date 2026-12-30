import { CUBE_COLORS } from "@/features/puzzle-3d/lib/cubeColors";

const KEYS: Record<string, string> = {
  U: "settings.color.yellow",
  R: "settings.color.orange",
  F: "settings.color.green",
  D: "settings.color.white",
  L: "settings.color.red",
  B: "settings.color.blue",
};

/** Khoá chữ của tên màu ("Đỏ"), theo mã màu đang vẽ; khối có bảng màu riêng (Megaminx, Pyraminx) thì trả null. */
export function stickerColorKey(fill: string): string | null {
  const face = Object.keys(KEYS).find(name => CUBE_COLORS[name]?.toLowerCase() === fill.toLowerCase());
  return face ? KEYS[face]! : null;
}
