/**
 * Lộ trình học Rubik 3×3 từ con số 0: bốn chặng, mỗi chặng có các bài ngắn.
 * Chữ của bài nằm trong `lib/i18n/learn.ts` (khoá `learn.<id bài>.title|summary|step1..N`).
 */

export type StageId = 0 | 1 | 2 | 3;

export type LearnAlg = {
  /** Tên hiển thị (tên công thức quốc tế, không dịch). */
  name: string;
  alg: string;
  /** Khoá i18n giải thích ngắn khi nào dùng công thức này. */
  noteKey?: string;
};

export type LessonAction = {
  href: string;
  labelKey: string;
};

export type LearnLesson = {
  id: string;
  stage: StageId;
  /** Số bước có chữ (`step1`..`stepN`). */
  steps: number;
  algs?: readonly LearnAlg[];
  action?: LessonAction;
  /** Bài đặc biệt có phần tương tác riêng. */
  kind?: "notation" | "glossary" | "quiz";
};

export type LearnStage = {
  id: StageId;
  /** Mốc đo được để sang chặng sau. */
  milestone: "quiz" | "layerByLayer" | "transition" | "cfop";
};

export const STAGES: readonly LearnStage[] = [
  { id: 0, milestone: "quiz" },
  { id: 1, milestone: "layerByLayer" },
  { id: 2, milestone: "transition" },
  { id: 3, milestone: "cfop" },
];

const SOLVE_TAB: LessonAction = { href: "/learn/solve", labelKey: "learn.action.solve" };
const PLAY: LessonAction = { href: "/play", labelKey: "learn.action.play" };
const TIMER: LessonAction = { href: "/timer", labelKey: "learn.action.timer" };
const REVIEW: LessonAction = { href: "/learn/review", labelKey: "learn.action.review" };

export const LESSONS: readonly LearnLesson[] = [
  // Chặng 0: làm quen
  { id: "s0-parts", stage: 0, steps: 4, action: PLAY },
  { id: "s0-notation", stage: 0, steps: 4, kind: "notation" },
  { id: "s0-rotations", stage: 0, steps: 3, kind: "notation" },
  { id: "s0-terms", stage: 0, steps: 1, kind: "glossary" },
  { id: "s0-quiz", stage: 0, steps: 1, kind: "quiz" },

  // Chặng 1: phương pháp cơ bản, ba tầng
  { id: "s1-daisy", stage: 1, steps: 4, action: SOLVE_TAB },
  {
    id: "s1-cross",
    stage: 1,
    steps: 3,
    algs: [{ name: "F2", alg: "F2", noteKey: "learn.alg.dropEdge" }],
    action: SOLVE_TAB,
  },
  {
    id: "s1-corners",
    stage: 1,
    steps: 4,
    algs: [{ name: "Sexy move", alg: "R U R' U'", noteKey: "learn.alg.trigger" }],
    action: SOLVE_TAB,
  },
  {
    id: "s1-middle",
    stage: 1,
    steps: 5,
    algs: [
      { name: "Right", alg: "U R U' R' U' F' U F", noteKey: "learn.alg.insertRight" },
      { name: "Left", alg: "U' L' U L U F U' F'", noteKey: "learn.alg.insertLeft" },
    ],
    action: SOLVE_TAB,
  },
  {
    id: "s1-topcross",
    stage: 1,
    steps: 4,
    algs: [
      { name: "Line", alg: "F R U R' U' F'", noteKey: "learn.alg.topLine" },
      { name: "L", alg: "F U R U' R' F'", noteKey: "learn.alg.topL" },
    ],
    action: SOLVE_TAB,
  },
  {
    id: "s1-toporient",
    stage: 1,
    steps: 3,
    algs: [
      { name: "Sune", alg: "R U R' U R U2 R'", noteKey: "learn.alg.sune" },
      { name: "Anti-Sune", alg: "R U2 R' U' R U' R'", noteKey: "learn.alg.antiSune" },
    ],
    action: SOLVE_TAB,
  },
  {
    id: "s1-topcorners",
    stage: 1,
    steps: 3,
    algs: [{ name: "A-perm", alg: "R' F R' B2 R F' R' B2 R2", noteKey: "learn.alg.aPerm" }],
    action: SOLVE_TAB,
  },
  {
    id: "s1-topedges",
    stage: 1,
    steps: 3,
    algs: [
      { name: "U-perm (a)", alg: "R U' R U R U R U' R' U' R2", noteKey: "learn.alg.uPerm" },
      { name: "U-perm (b)", alg: "R2 U R U R' U' R' U' R' U R'", noteKey: "learn.alg.uPermB" },
    ],
    action: SOLVE_TAB,
  },

  // Chặng 2: chuyển tiếp sang CFOP
  { id: "s2-inspect", stage: 2, steps: 4, action: TIMER },
  {
    id: "s2-f2l",
    stage: 2,
    steps: 5,
    algs: [
      { name: "R U R'", alg: "R U R'", noteKey: "learn.alg.f2lRight" },
      { name: "F' U' F", alg: "F' U' F", noteKey: "learn.alg.f2lFront" },
    ],
    action: PLAY,
  },
  {
    id: "s2-oll",
    stage: 2,
    steps: 3,
    algs: [
      { name: "Line", alg: "F R U R' U' F'", noteKey: "learn.alg.topLine" },
      { name: "L", alg: "F U R U' R' F'", noteKey: "learn.alg.topL" },
      { name: "Sune", alg: "R U R' U R U2 R'", noteKey: "learn.alg.sune" },
      { name: "Anti-Sune", alg: "R U2 R' U' R U' R'", noteKey: "learn.alg.antiSune" },
      { name: "H", alg: "F R U R' U' R U R' U' R U R' U' F'", noteKey: "learn.alg.ollH" },
      { name: "Pi", alg: "R U2 R2 U' R2 U' R2 U2 R", noteKey: "learn.alg.ollPi" },
      { name: "U", alg: "R2 D R' U2 R D' R' U2 R'", noteKey: "learn.alg.ollU" },
      { name: "T", alg: "r U R' U' r' F R F'", noteKey: "learn.alg.ollT" },
      { name: "L (corners)", alg: "F R' F' r U R U' r'", noteKey: "learn.alg.ollL" },
    ],
    action: REVIEW,
  },
  {
    id: "s2-pll",
    stage: 2,
    steps: 3,
    algs: [
      { name: "A-perm", alg: "R' F R' B2 R F' R' B2 R2", noteKey: "learn.alg.aPerm" },
      { name: "Y-perm", alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'", noteKey: "learn.alg.yPerm" },
      { name: "U-perm (a)", alg: "R U' R U R U R U' R' U' R2", noteKey: "learn.alg.uPerm" },
      { name: "U-perm (b)", alg: "R2 U R U R' U' R' U' R' U R'", noteKey: "learn.alg.uPermB" },
      { name: "H-perm", alg: "M2 U M2 U2 M2 U M2", noteKey: "learn.alg.hPerm" },
      { name: "Z-perm", alg: "M2 U M2 U M' U2 M2 U2 M' U2", noteKey: "learn.alg.zPerm" },
    ],
    action: REVIEW,
  },
  { id: "s2-speed", stage: 2, steps: 4, action: TIMER },

  // Chặng 3: CFOP đầy đủ
  { id: "s3-cross", stage: 3, steps: 3, action: TIMER },
  { id: "s3-f2l", stage: 3, steps: 3, action: REVIEW },
  { id: "s3-oll", stage: 3, steps: 3, action: REVIEW },
  { id: "s3-pll", stage: 3, steps: 3, action: REVIEW },
  { id: "s3-advanced", stage: 3, steps: 3, action: REVIEW },
];

export const lessonsOfStage = (stage: StageId): LearnLesson[] =>
  LESSONS.filter(lesson => lesson.stage === stage);

/** Thuật ngữ trong bài "Thuật ngữ cần biết". Chữ: `learn.term.<id>.name|desc`. */
export const GLOSSARY: readonly string[] = [
  "cross",
  "f2l",
  "oll",
  "pll",
  "slot",
  "pair",
  "case",
  "alg",
  "trigger",
  "orientation",
  "permutation",
  "parity",
  "inspection",
  "auf",
  "lookahead",
  "tps",
  "fingertricks",
];

/** Các nước trong bảng ký hiệu (bài "Ký hiệu mặt" và "Xoay khối"). */
export const FACE_MOVES = ["U", "D", "R", "L", "F", "B"] as const;
export const ROTATION_MOVES = ["x", "y", "z", "M", "E", "S", "r", "u"] as const;
