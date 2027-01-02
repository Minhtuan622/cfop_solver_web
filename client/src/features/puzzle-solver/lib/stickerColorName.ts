import { CUBE_COLORS } from "@/features/puzzle-3d/lib/cubeColors";
import { CROSS_COLOR_KEY } from "@/lib/scrambleOrientation";

const KEYS: Record<string, string> = CROSS_COLOR_KEY;


/** Khoá chữ của tên màu ("Đỏ"), theo mã màu đang vẽ; khối có bảng màu riêng (Megaminx, Pyraminx) thì trả null. */
export function stickerColorKey(fill: string): string | null {
  const face = Object.keys(KEYS).find(name => CUBE_COLORS[name]?.toLowerCase() === fill.toLowerCase());
  return face ? KEYS[face]! : null;
}
