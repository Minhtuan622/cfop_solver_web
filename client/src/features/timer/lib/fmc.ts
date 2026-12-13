import { applyFastMoves, FAST_MOVE_NAMES, invertAlgorithm, isSolvedAnyOrientation, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { readStoredJson, writeStoredValue } from "@/lib/browserStorage";

/** Quy định WCA E: 60 phút, tối đa 80 nước, đếm theo OBTM. */
export const FMC_TIME_LIMIT_MS = 60 * 60 * 1000;
export const FMC_WARNING_MS = 5 * 60 * 1000;
export const FMC_MOVE_LIMIT = 80;
export const FMC_MAX_NOTES = 20_000;

const VALID_MOVES = new Set(FAST_MOVE_NAMES);

export type FmcError =
  | { kind: "unknownMove"; line: number; token: string }
  | { kind: "sliceMove"; line: number; token: string }
  | { kind: "nested"; line: number }
  | { kind: "unbalanced"; line: number };

export type FmcStep = { move: string; inverse: boolean; line: number };
export type FmcLine = { label: string; steps: FmcStep[]; comment: string };
export type FmcParse = {
  lines: FmcLine[];
  errors: FmcError[];
  /** Nước viết ở mặt thường, theo thứ tự gõ. */
  normal: string[];
  /** Nước viết trong ngoặc (trên scramble nghịch đảo), theo thứ tự gõ. */
  inverse: string[];
};

/** Chuẩn hoá một ký hiệu nước: dấu nháy kiểu khác, R2', Rw, R3… ; trả null nếu không hợp lệ. */
export function normalizeFmcMove(raw: string): string | null {
  let token = raw.trim().replace(/[’‘`´′ʼ]/g, "'");
  if (!token) return null;
  // "R'2" là cách viết khác của R2.
  if (/'2$/.test(token)) token = `${token.slice(0, -2)}2`;
  token = token.replace(/^([URFDLB])w/, (_, face: string) => face.toLowerCase());
  if (/2'$/.test(token)) token = token.slice(0, -1);
  if (/3'$/.test(token)) token = token.slice(0, -2);
  else if (/3$/.test(token)) token = `${token.slice(0, -1)}'`;
  return VALID_MOVES.has(token) ? token : null;
}

const isSliceMove = (move: string) => "MES".includes(move[0]);

/** Nhãn đứng trước dấu hai chấm (EO, Block, Skeleton, Insertion…); phần sau `//` là ghi chú. */
export function parseFmcNotes(text: string): FmcParse {
  const lines: FmcLine[] = [];
  const errors: FmcError[] = [];
  const normal: string[] = [];
  const inverse: string[] = [];
  let depth = 0;
  text.slice(0, FMC_MAX_NOTES).split(/\r?\n/).forEach((rawLine, lineIndex) => {
    const line = lineIndex + 1;
    const [code, ...commentParts] = rawLine.split("//");
    const colon = code.indexOf(":");
    const label = colon >= 0 ? code.slice(0, colon).trim().slice(0, 24) : "";
    const body = colon >= 0 ? code.slice(colon + 1) : code;
    const steps: FmcStep[] = [];
    // Ngoặc được giữ qua nhiều dòng: người dùng có thể mở ngoặc ở dòng này và đóng ở dòng sau.
    for (const piece of body.match(/\(|\)|[^\s()]+/g) ?? []) {
      if (piece === "(") {
        if (depth > 0) errors.push({ kind: "nested", line });
        depth += 1;
        continue;
      }
      if (piece === ")") {
        if (depth === 0) errors.push({ kind: "unbalanced", line });
        else depth -= 1;
        continue;
      }
      for (const part of piece.split(",").filter(Boolean)) {
        const move = normalizeFmcMove(part);
        if (!move) {
          errors.push({ kind: "unknownMove", line, token: part });
          continue;
        }
        // Luật WCA E2b chỉ cho nước mặt, lớp ngoài và xoay khối; M, E, S phải viết lại bằng nước mặt.
        if (isSliceMove(move)) {
          errors.push({ kind: "sliceMove", line, token: part });
          continue;
        }
        const inside = depth > 0;
        steps.push({ move, inverse: inside, line });
        (inside ? inverse : normal).push(move);
      }
    }
    lines.push({ label, steps, comment: commentParts.join("//").trim() });
  });
  if (depth > 0) errors.push({ kind: "unbalanced", line: lines.length });
  return { lines, errors, normal, inverse };
}

/** Lời giải cuối = các nước thường, rồi nghịch đảo của các nước trong ngoặc (NISS). */
export function assembleFmcSolution(parse: Pick<FmcParse, "normal" | "inverse">): string[] {
  const tail = parse.inverse.length ? invertAlgorithm(parse.inverse.join(" ")).split(" ").filter(Boolean) : [];
  return [...parse.normal, ...tail];
}

/** Đếm theo OBTM: nước mặt và lớp ngoài (kể cả Rw) = 1, M/E/S = 2, xoay cả khối = 0. */
export function countObtm(moves: readonly string[]): number {
  return moves.reduce((sum, move) => {
    const face = move[0];
    if ("xyz".includes(face)) return sum;
    if ("MES".includes(face)) return sum + 2;
    return sum + 1;
  }, 0);
}

export type FmcValidation =
  | { status: "ok"; moves: number }
  | { status: "empty"; moves: 0 }
  | { status: "unsolved"; moves: number }
  | { status: "tooLong"; moves: number }
  | { status: "invalid"; moves: number };

export function scrambleState(scramble: string): string | null {
  try {
    return applyFastMoves(SOLVED_FAST_STATE, scramble);
  } catch {
    return null;
  }
}

/** Trạng thái sau khi chạy `solution` trên scramble (null nếu scramble hoặc nước không dùng được). */
export function fmcStateAfter(scramble: string, solution: readonly string[]): string | null {
  const start = scrambleState(scramble);
  if (!start) return null;
  try {
    return applyFastMoves(start, solution.join(" "));
  } catch {
    return null;
  }
}

export function validateFmcSolution(scramble: string, solution: readonly string[], limit = FMC_MOVE_LIMIT): FmcValidation {
  const moves = countObtm(solution);
  if (!solution.length) return { status: "empty", moves: 0 };
  const state = fmcStateAfter(scramble, solution);
  if (!state) return { status: "invalid", moves };
  if (!isSolvedAnyOrientation(state)) return { status: "unsolved", moves };
  if (moves > limit) return { status: "tooLong", moves };
  return { status: "ok", moves };
}

/** Mean of 3: cần đủ ba kết quả hợp lệ; một DNF (null) làm cả Mo3 là DNF. */
export function fmcMean(results: readonly (number | null)[]): number | null {
  if (results.length < 3 || results.slice(0, 3).some(value => value === null)) return null;
  const sum = (results.slice(0, 3) as number[]).reduce((total, value) => total + value, 0);
  return Math.round((sum / 3) * 100) / 100;
}

// ------------------------------------------------------------ Lưu bài đang làm

export type FmcAttempt = {
  version: 1;
  scramble: string;
  notes: string;
  startedAt: number;
  unlimited: boolean;
  mo3: boolean;
  /** Kết quả các lượt Mo3 đã nộp (null = DNF). */
  mo3Results: (number | null)[];
};

const ATTEMPT_KEY = "cfop-fmc-attempt-v1";

export function emptyFmcAttempt(scramble: string, now = Date.now()): FmcAttempt {
  return { version: 1, scramble, notes: "", startedAt: now, unlimited: false, mo3: false, mo3Results: [] };
}

export function readFmcAttempt(): FmcAttempt | null {
  const raw = readStoredJson<Partial<FmcAttempt> | null>(ATTEMPT_KEY, null);
  if (!raw || typeof raw !== "object" || typeof raw.scramble !== "string" || !raw.scramble.trim()) return null;
  const results = Array.isArray(raw.mo3Results) ? raw.mo3Results.slice(0, 3).map(value => (typeof value === "number" && Number.isFinite(value) ? value : null)) : [];
  return {
    version: 1,
    scramble: raw.scramble.slice(0, 600),
    notes: typeof raw.notes === "string" ? raw.notes.slice(0, FMC_MAX_NOTES) : "",
    startedAt: typeof raw.startedAt === "number" && Number.isFinite(raw.startedAt) ? raw.startedAt : Date.now(),
    unlimited: Boolean(raw.unlimited),
    mo3: Boolean(raw.mo3),
    mo3Results: results,
  };
}

export function writeFmcAttempt(attempt: FmcAttempt | null) {
  writeStoredValue(ATTEMPT_KEY, attempt ? JSON.stringify(attempt) : "");
}

export const fmcRemainingMs = (attempt: Pick<FmcAttempt, "startedAt" | "unlimited">, now = Date.now()) =>
  attempt.unlimited ? Infinity : Math.max(0, FMC_TIME_LIMIT_MS - (now - attempt.startedAt));

export function formatFmcClock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  return `${String(minutes).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

// ------------------------------------------------------------ Mo3 đang chơi

export type FmcMo3State = { enabled: boolean; results: (number | null)[] };
const MO3_KEY = "cfop-fmc-mo3-v1";

export function readFmcMo3(): FmcMo3State {
  const raw = readStoredJson<Partial<FmcMo3State> | null>(MO3_KEY, null);
  const results = Array.isArray(raw?.results) ? raw.results.slice(0, 3).map(value => (typeof value === "number" && Number.isFinite(value) ? value : null)) : [];
  return { enabled: Boolean(raw?.enabled), results };
}
export function writeFmcMo3(state: FmcMo3State) { writeStoredValue(MO3_KEY, JSON.stringify(state)); }

/** Kết quả hợp lệ (không DNF) của event FMC, mới nhất trước. Bỏ qua lượt 333fm bấm giờ kiểu cũ (không có `fmc`). */
export function fmcResults(entries: readonly { penalty: string; moves: number; eventId?: string; fmc?: unknown }[]) {
  return entries.filter(entry => entry.eventId === "333fm" && Boolean(entry.fmc) && entry.penalty !== "DNF" && entry.moves > 0).map(entry => entry.moves);
}
