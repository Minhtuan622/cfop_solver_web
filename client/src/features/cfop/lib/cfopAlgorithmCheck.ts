// Chỉ import tương đối: file này cũng được server dùng để kiểm công thức người dùng gửi lên.
import { applyFastMoves, invertAlgorithm, isSolvedAnyOrientation, parseFastMoves, SOLVED_FAST_STATE } from "../../../lib/fastCube";

export const MAX_ALGORITHM_LENGTH = 600;
export const MAX_ALGORITHM_MOVES = 60;

export type AlgorithmFailure = "empty" | "tooLong" | "unsupported" | "wrong";
export type AlgorithmCheck = { ok: true; algorithm: string } | { ok: false; reason: AlgorithmFailure; token?: string };

const MOVE_TOKEN = /^(?:[URFDLB]w?|[urfdlb]|[MES]|[xyz])(2|')?$/;
const AUF = ["", "U", "U'", "U2"] as const;

/** Chuẩn hoá cách viết: bỏ ngoặc và dấu phẩy, `R2'` thành `R2`; giữ nguyên Rw/r như người dùng gõ. */
export function normalizeAlgorithmText(text: string): AlgorithmCheck {
  if (text.length > MAX_ALGORITHM_LENGTH) return { ok: false, reason: "tooLong" };
  const tokens = text.replace(/[(),]/g, " ").split(/\s+/).filter(Boolean);
  if (!tokens.length) return { ok: false, reason: "empty" };
  if (tokens.length > MAX_ALGORITHM_MOVES) return { ok: false, reason: "tooLong" };
  const normalized: string[] = [];
  for (const raw of tokens) {
    const token = raw.replace(/2'$|'2$/, "2").replace(/[’′]/g, "'");
    if (!MOVE_TOKEN.test(token)) return { ok: false, reason: "unsupported", token: raw };
    normalized.push(token);
  }
  return { ok: true, algorithm: normalized.join(" ") };
}

/** Dạng chuẩn để so trùng: Rw và r là một nước, bỏ khác biệt cách viết. */
export function algorithmKey(algorithm: string): string {
  return parseFastMoves(algorithm).join(" ");
}

/**
 * Công thức của người dùng có giải đúng case của công thức mặc định không: áp công thức lên trạng thái case
 * (cho phép lệch AUF ở đầu và cuối) rồi xem khối đã giải, kể cả khi bị xoay cả khối.
 */
export function checkCfopAlgorithm(defaultAlgorithm: string, userText: string): AlgorithmCheck {
  const normalized = normalizeAlgorithmText(userText);
  if (!normalized.ok) return normalized;
  const caseState = applyFastMoves(SOLVED_FAST_STATE, invertAlgorithm(defaultAlgorithm));
  for (const before of AUF) {
    for (const after of AUF) {
      const result = applyFastMoves(caseState, `${before} ${normalized.algorithm} ${after}`);
      if (isSolvedAnyOrientation(result)) return normalized;
    }
  }
  return { ok: false, reason: "wrong" };
}
