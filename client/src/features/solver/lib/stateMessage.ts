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
) {
  if (validation.valid) return t("home.state.valid");
  // Chưa tô đủ 54 ô: lời nhắn đã theo đúng ngôn ngữ, giữ nguyên.
  if (validation.message === t("home.incompleteState")) return validation.message;
  const count = /^Color ([URFDLB]) must appear/.exec(validation.message);
  if (count) return t("home.state.colorCount", { color: t(FACE_COLOR_KEY[count[1]!]!) });
  return t("home.state.impossible");
}
