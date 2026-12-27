// Chỉ import tương đối: file này cũng được server dùng để kiểm công thức người dùng gửi lên.
import { applyFastMoves, invertAlgorithm, isSolvedAnyOrientation, parseFastMoves, SOLVED_FAST_STATE } from "../../../lib/fastCube";
import type { CfopFamily } from "./cfopCatalogData";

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
 * Mục tiêu của một nhóm case sau khi chạy công thức (đã cho lệch AUF):
 * - `full`: cả khối giải xong (PLL).
 * - `f2l`: hai tầng dưới nguyên vẹn, tầng trên tuỳ ý (F2L).
 * - `oll`: F2L nguyên vẹn và mặt trên cùng màu, hoán vị tầng trên tuỳ ý (OLL).
 * - `cll`: như `oll` và các góc tầng trên đã đúng chỗ, cạnh tầng trên tuỳ ý (COLL, OLLCP).
 */
export type AlgorithmGoal = "full" | "f2l" | "oll" | "cll";

export function algorithmGoalForFamily(family: CfopFamily | undefined): AlgorithmGoal {
  switch (family) {
    case "f2l":
      return "f2l";
    case "oll":
    case "oh-oll":
      return "oll";
    case "coll":
    case "ollcp":
      return "cll";
    default:
      return "full";
  }
}

const SIDE_FACES = [1, 2, 4, 5] as const; // R, F, L, B; hàng 0 của mỗi mặt nằm sát mặt U.
const D_FACE = 3;
const WHOLE_CUBE_ORIENTATIONS = ["", "x", "x2", "x'", "z", "z'"].flatMap(top =>
  ["", "y", "y2", "y'"].map(spin => `${top} ${spin}`.trim()),
);

function faceMatchesCenter(state: string, face: number, indices: readonly number[]): boolean {
  const center = state[face * 9 + 4];
  return indices.every(index => state[face * 9 + index] === center);
}

function meetsGoalUpright(state: string, goal: Exclude<AlgorithmGoal, "full">): boolean {
  // Tầng dưới phải là đúng mặt D ban đầu, tránh nhận nhầm một "F2L" dựng ở mặt khác.
  if (state[D_FACE * 9 + 4] !== "D") return false;
  if (!faceMatchesCenter(state, D_FACE, [0, 1, 2, 3, 4, 5, 6, 7, 8])) return false;
  if (!SIDE_FACES.every(face => faceMatchesCenter(state, face, [3, 4, 5, 6, 7, 8]))) return false;
  if (goal === "f2l") return true;
  if (!faceMatchesCenter(state, 0, [0, 1, 2, 3, 4, 5, 6, 7, 8])) return false;
  if (goal === "oll") return true;
  return SIDE_FACES.every(face => faceMatchesCenter(state, face, [0, 2]));
}

export function meetsAlgorithmGoal(state: string, goal: AlgorithmGoal): boolean {
  if (goal === "full") return isSolvedAnyOrientation(state);
  return WHOLE_CUBE_ORIENTATIONS.some(rotation => meetsGoalUpright(rotation ? applyFastMoves(state, rotation) : state, goal));
}

/**
 * Công thức của người dùng có giải đúng case của công thức mặc định không: áp công thức lên trạng thái case
 * (cho phép lệch AUF ở đầu và cuối) rồi xem đã đạt mục tiêu của nhóm case chưa, kể cả khi bị xoay cả khối.
 * PLL phải giải xong cả khối; OLL chỉ cần mặt trên cùng màu và F2L nguyên vẹn, vì công thức OLL khác nhau
 * có thể để lại hoán vị tầng trên khác nhau. Không truyền `family` thì kiểm giải hết như trước.
 */
export function checkCfopAlgorithm(defaultAlgorithm: string, userText: string, family?: CfopFamily): AlgorithmCheck {
  const normalized = normalizeAlgorithmText(userText);
  if (!normalized.ok) return normalized;
  const goal = algorithmGoalForFamily(family);
  const caseState = applyFastMoves(SOLVED_FAST_STATE, invertAlgorithm(defaultAlgorithm));
  for (const before of AUF) {
    const submitted = applyFastMoves(caseState, `${before} ${normalized.algorithm}`);
    // AUF adjusts the original last layer, not whichever face is written U
    // after the user changes grip. A legal cube rotation preserves clockwise
    // turn direction, so retain the suffix but use the current U-color face.
    const topFace = ["U", "R", "F", "D", "L", "B"].find((_, index) => submitted[index * 9 + 4] === "U");
    if (!topFace) continue;
    for (const after of AUF) {
      const result = after ? applyFastMoves(submitted, topFace + after.slice(1)) : submitted;
      if (meetsAlgorithmGoal(result, goal)) return normalized;
    }
  }
  return { ok: false, reason: "wrong" };
}
