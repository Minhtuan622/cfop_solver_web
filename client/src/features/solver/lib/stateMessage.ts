import type { CubeValidation } from "@/lib/solverRuntime";

const FACE_COLOR_KEY: Record<string, string> = {
  U: "cube.color.yellow",
  R: "cube.color.orange",
  F: "cube.color.green",
  D: "cube.color.white",
  L: "cube.color.red",
  B: "cube.color.blue",
};

/** Lời nhắn kiểm tra khối theo ngôn ngữ đang chọn, gọi tên màu thay cho ký hiệu mặt. */
export function stateMessage(
  validation: CubeValidation,
  t: (key: string, values?: Record<string, string | number>) => string,
  /** Chuỗi 54 sticker đang tô: có nó thì báo được màu nào thừa, màu nào thiếu. */
  state = "",
) {
  if (validation.valid) return t("home.state.valid");
  // Chưa tô đủ 54 ô: lời nhắn đã theo đúng ngôn ngữ, giữ nguyên.
  if (validation.message === t("home.incompleteState")) return validation.message;
  const count = /^Color ([URFDLB]) must appear/.exec(validation.message);
  if (count) {
    const color = (face: string) => t(FACE_COLOR_KEY[face]!);
    const amounts = Object.keys(FACE_COLOR_KEY).map(face => [face, state.split(face).length - 1] as const);
    const list = (wrong: typeof amounts) => wrong.map(([face, n]) => `${color(face)} (${n})`).join(", ");
    const over = amounts.filter(([, n]) => n > 9);
    const under = amounts.filter(([, n]) => n < 9);
    return state.length === 54 && over.length && under.length
      ? t("home.state.colorOffBy", { over: list(over), under: list(under) })
      : t("home.state.colorCount", { color: color(count[1]!) });
  }
  const piece = /^Invalid (corner|edge) colors at [^:]+: ([URFDLB]+)$/.exec(validation.message);
  if (piece) {
    const colors = [...piece[2]!].map(face => t(FACE_COLOR_KEY[face]!)).join(", ");
    return t(piece[1] === "corner" ? "home.state.noCorner" : "home.state.noEdge", { colors });
  }
  return t("home.state.impossible");
}
