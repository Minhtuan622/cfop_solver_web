import { isThreeByThreeEvent, timerPreviewPuzzleId, type TimerEventId } from "./timerEvents";

/**
 * Ký hiệu nhập solution theo từng event. Mỗi event có bộ nút riêng đúng với ký hiệu của khối đó;
 * mọi token phải được `cubing` (kpuzzle của khối tương ứng) chấp nhận, có test khoá lại.
 */
export type NotationGroup = {
  id: string;
  /** Khoá i18n của tên nhóm. */
  labelKey: string;
  moves: readonly string[];
  /** Hậu tố thêm vào mỗi nước: "" là quay thuận, "'" là ngược, "2" là hai lần. */
  suffixes: readonly string[];
};

export type SolutionNotation =
  | { kind: "moves"; groups: readonly NotationGroup[] }
  | { kind: "square1" }
  | { kind: "clock" }
  | { kind: "none" };

const ALL_SUFFIXES = ["", "'", "2"] as const;
const PRIME_ONLY = ["", "'"] as const;

const group = (id: string, labelKey: string, moves: readonly string[], suffixes: readonly string[] = ALL_SUFFIXES): NotationGroup => ({
  id,
  labelKey,
  moves,
  suffixes,
});

const FACES = ["U", "R", "F", "D", "L", "B"] as const;
const faces = () => group("faces", "notation.group.faces", FACES);
const rotations = () => group("rotations", "notation.group.rotations", ["x", "y", "z"]);
const wide = () => group("wide", "notation.group.wide", FACES.map(face => `${face}w`));
const wideThree = () => group("wide3", "notation.group.wide3", FACES.map(face => `3${face}w`));

const CUBE_333: SolutionNotation = {
  kind: "moves",
  groups: [
    faces(),
    group("wideLower", "notation.group.wideLower", ["u", "r", "f", "d", "l", "b"]),
    group("slices", "notation.group.slices", ["M", "E", "S"]),
    rotations(),
  ],
};

const NOTATIONS: Record<TimerEventId, SolutionNotation> = {
  "222": { kind: "moves", groups: [faces(), rotations()] },
  "333": CUBE_333,
  "333oh": CUBE_333,
  "333bf": CUBE_333,
  "333fm": CUBE_333,
  "333mbf": { kind: "none" },
  "444": { kind: "moves", groups: [faces(), wide(), rotations()] },
  "444bf": { kind: "moves", groups: [faces(), wide(), rotations()] },
  "555": { kind: "moves", groups: [faces(), wide(), wideThree(), rotations()] },
  "555bf": { kind: "moves", groups: [faces(), wide(), wideThree(), rotations()] },
  "666": { kind: "moves", groups: [faces(), wide(), wideThree(), rotations()] },
  "777": { kind: "moves", groups: [faces(), wide(), wideThree(), rotations()] },
  pyram: {
    kind: "moves",
    groups: [
      group("faces", "notation.group.faces", ["U", "L", "R", "B"], PRIME_ONLY),
      group("tips", "notation.group.tips", ["u", "l", "r", "b"], PRIME_ONLY),
    ],
  },
  skewb: { kind: "moves", groups: [group("faces", "notation.group.faces", ["U", "R", "L", "B"], PRIME_ONLY)] },
  minx: {
    kind: "moves",
    groups: [
      group("wrist", "notation.group.wrist", ["R++", "R--", "D++", "D--"], [""]),
      group("faces", "notation.group.faces", ["U", "F", "R", "L", "BL", "BR", "DL", "DR", "FL", "FR", "B", "D"]),
    ],
  },
  fto: {
    kind: "moves",
    groups: [group("faces", "notation.group.faces", ["F", "B", "U", "D", "L", "R", "BL", "BR"], PRIME_ONLY)],
  },
  sq1: { kind: "square1" },
  clock: { kind: "clock" },
};

export function solutionNotationFor(eventId: TimerEventId): SolutionNotation {
  return NOTATIONS[eventId];
}

/** Event nào cũng nhập được solution, trừ MBLD (một lượt gồm nhiều cube, mỗi cube một scramble). */
export function supportsSolutionInput(eventId: TimerEventId) {
  return NOTATIONS[eventId].kind !== "none";
}

/** 3×3 dùng bộ kiểm tra nhanh `fastCube`; các event còn lại kiểm bằng `cubing` (async). */
export function usesFastCubeValidation(eventId: TimerEventId) {
  return isThreeByThreeEvent(eventId) && eventId !== "333mbf";
}

// 3×3 (và 2×2): cho phép viết liền "RUR'" như trước đây.
const CUBE_TOKEN = /(?:[URFDLB]w?|[urfdlbMESxyz])(?:2|')?/g;
const SQUARE1_TOKEN = /\(\s*-?\d+\s*,\s*-?\d+\s*\)\s*\/?|\//g;

/** Tách chuỗi solution thành từng nước theo ký hiệu của event. */
export function tokenizeSolution(eventId: TimerEventId, text: string): string[] {
  const kind = NOTATIONS[eventId].kind;
  if (kind === "square1")
    return (text.match(SQUARE1_TOKEN) ?? []).map(token => token.replace(/\s+/g, ""));
  if (eventId === "222" || isThreeByThreeEvent(eventId)) return text.match(CUBE_TOKEN) ?? [];
  return text
    .replace(/[(),]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

export function hasSolutionPreview(eventId: TimerEventId) {
  return supportsSolutionInput(eventId) && timerPreviewPuzzleId(eventId) !== null;
}

// Clock: tám mặt số + ALL, mỗi nước có độ lớn 1–6 và dấu +/-.
export const CLOCK_TARGETS = ["UR", "DR", "DL", "UL", "U", "R", "D", "L", "ALL"] as const;
export const CLOCK_PINS = ["UR", "DR", "DL", "UL"] as const;
export const CLOCK_AMOUNTS = [1, 2, 3, 4, 5, 6] as const;
