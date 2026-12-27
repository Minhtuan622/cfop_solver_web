/**
 * Lộ trình học Rubik 3×3 từ con số 0 tới sub 15: bảy chặng, mỗi chặng có các bài ngắn.
 * Chữ của bài nằm trong `lib/i18n/learn.ts` (khoá `learn.<id bài>.title|summary|step1..N`).
 */

import { KEYHOLE_EXERCISE_HREF } from "./keyholeRoute";
import {
  BLD_LESSONS,
  CLOCK_LESSONS,
  FIVE_BLD_LESSONS,
  FMC_LESSONS,
  FOUR_BLD_LESSONS,
  MEGAMINX_LESSONS,
  FTO_LESSONS,
  MULTI_BLD_LESSONS,
  OH_LESSONS,
  PYRAMINX_LESSONS,
  SKEWB_LESSONS,
  SQUARE_ONE_LESSONS,
} from "./curriculumEvents";

export type StageId = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Event có lộ trình riêng: 3×3 (mặc định), các khối NxN, OH, BLD, MBLD, FMC và các puzzle khác. Mã theo event WCA. */
export type TrackId =
  | "333" | "222" | "444" | "555" | "666" | "777"
  | "333oh" | "333bf" | "333fm" | "333mbf" | "444bf" | "555bf"
  | "pyram" | "skewb" | "minx" | "fto" | "sq1" | "clock";
export const TRACKS: readonly TrackId[] = [
  "222", "333", "444", "555", "666", "777",
  "333oh", "333bf", "333fm", "333mbf", "444bf", "555bf",
  "pyram", "skewb", "minx", "fto", "sq1", "clock",
];

/** Mốc qua chặng. `lessons`: học hết các bài của chặng; còn lại đo bằng dữ liệu Bấm giờ. */
export type MilestoneKind =
  | "quiz"
  | "layerByLayer"
  | "transition"
  | "cfop"
  | "sub25"
  | "sub20"
  | "sub15"
  | "lessons"
  | "twoBasic"
  | "twoSpeed"
  | "fourBasic"
  | "fourSpeed"
  | "fiveBasic"
  | "fiveSpeed"
  | "sixBasic"
  | "sixSpeed"
  | "sevenBasic"
  | "sevenSpeed"
  | "ohBasic" | "ohSpeed"
  | "bfBasic" | "bfSpeed" | "bf4Basic" | "bf4Speed" | "bf5Basic" | "bf5Speed"
  | "pyBasic" | "pySpeed" | "skBasic" | "skSpeed" | "mxBasic" | "mxSpeed" | "ftBasic" | "ftSpeed"
  | "sqBasic" | "sqSpeed" | "ckBasic" | "ckSpeed";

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
  /** Khối dùng cho các alg minh hoạ; mặc định 3×3. */
  demo?: "222" | "444" | "555" | "666" | "777" | "pyram" | "skewb" | "minx" | "fto";
};

export type LearnStage = {
  id: StageId;
  /** Mốc đo được để sang chặng sau. */
  milestone: MilestoneKind;
};

export const STAGES: readonly LearnStage[] = [
  { id: 0, milestone: "quiz" },
  { id: 1, milestone: "layerByLayer" },
  { id: 2, milestone: "transition" },
  { id: 3, milestone: "cfop" },
  { id: 4, milestone: "sub25" },
  { id: 5, milestone: "sub20" },
  { id: 6, milestone: "sub15" },
];

const SOLVE_TAB: LessonAction = { href: "/learn/solve", labelKey: "learn.action.solve" };
const PLAY: LessonAction = { href: "/play", labelKey: "learn.action.play" };
const TIMER: LessonAction = { href: "/timer", labelKey: "learn.action.timer" };
const REVIEW: LessonAction = { href: "/learn/review", labelKey: "learn.action.review" };
const reviewPath = (path: "f2l" | "oll" | "pll"): LessonAction => ({ href: `/learn/review?path=${path}`, labelKey: "learn.action.review" });
const solveSample = (kind: string, scramble: string, labelKey: string): LessonAction => ({
  href: `/learn/solve?k=${kind}&s=${encodeURIComponent(scramble)}`,
  labelKey,
});
const REVIEW_TWO: LessonAction = { href: "/learn/review?lane=2x2", labelKey: "learn.action.review" };
const REVIEW_FIVE: LessonAction = { href: "/learn/review?lane=l2e", labelKey: "learn.action.review" };
const REVIEW_FOUR: LessonAction = { href: "/learn/review?lane=4x4", labelKey: "learn.action.review" };
const SOLVE_TWO = solveSample("222lbl", "R U2 R' F2 U R U' R2 F U2", "learn.action.solveTwo");
const FOUR_SAMPLE = "R U R' F2 Rw U2 Fw' D L2 Uw B' Rw2 U F'";
const SOLVE_FOUR = solveSample("444red", FOUR_SAMPLE, "learn.action.solveFour");
const SOLVE_YAU = solveSample("444yau", FOUR_SAMPLE, "learn.action.solveYau");
const SOLVE_BLD = solveSample("444bld", FOUR_SAMPLE, "learn.action.solveBld");
const SOLVE_HOYA = solveSample("444hoya", FOUR_SAMPLE, "learn.action.solveHoya");
const FIVE_SAMPLE = "R U R' F2 Rw U2 Fw' D L2 Uw B' 3Rw2 U F' 3Uw D2 Lw' B2 R2 U'";
const SOLVE_FIVE = solveSample("555red", FIVE_SAMPLE, "learn.action.solveFive");
const SOLVE_YAU_FIVE = solveSample("555yau", FIVE_SAMPLE, "learn.action.solveYauFive");
const SOLVE_HOYA_FIVE = solveSample("555hoya", FIVE_SAMPLE, "learn.action.solveHoyaFive");
const SOLVE_BLD_FIVE = solveSample("555bld", FIVE_SAMPLE, "learn.action.solveBldFive");
const SIX_SAMPLE = "R U R' F2 Rw U2 Fw' D L2 Uw B' 3Rw2 U F' 3Uw D2 Lw' B2 R2 U' 2L F2 3Fw";
const SOLVE_SIX = solveSample("666red", SIX_SAMPLE, "learn.action.solveSix");
const SOLVE_YAU_SIX = solveSample("666yau", SIX_SAMPLE, "learn.action.solveYauSix");
const SOLVE_HOYA_SIX = solveSample("666hoya", SIX_SAMPLE, "learn.action.solveHoyaSix");
const SOLVE_BLD_SIX = solveSample("666bld", SIX_SAMPLE, "learn.action.solveBldSix");
const SEVEN_SAMPLE = "R U R' F2 Rw U2 Fw' D L2 Uw B' 3Rw2 U F' 3Uw D2 Lw' B2 R2 U' 2L F2 3Fw 3Lw' Dw2 3Bw";
const SOLVE_SEVEN = solveSample("777red", SEVEN_SAMPLE, "learn.action.solveSeven");
const SOLVE_YAU_SEVEN = solveSample("777yau", SEVEN_SAMPLE, "learn.action.solveYauSeven");
const SOLVE_HOYA_SEVEN = solveSample("777hoya", SEVEN_SAMPLE, "learn.action.solveHoyaSeven");
const SOLVE_BLD_SEVEN = solveSample("777bld", SEVEN_SAMPLE, "learn.action.solveBldSeven");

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
  { id: "s3-f2l", stage: 3, steps: 3, action: reviewPath("f2l") },
  { id: "s3-oll", stage: 3, steps: 3, action: reviewPath("oll") },
  { id: "s3-pll", stage: 3, steps: 3, action: reviewPath("pll") },
  { id: "s3-advanced", stage: 3, steps: 3, action: REVIEW },

  // Chặng 4: xuống dưới 25 giây
  {
    id: "s4-pll",
    stage: 4,
    steps: 3,
    algs: [
      { name: "T-perm", alg: "R U R' U' R' F R2 U' R' U' R U R' F'", noteKey: "learn.alg.tPerm" },
      { name: "J-perm (b)", alg: "R U R' F' R U R' U' R' F R2 U' R'", noteKey: "learn.alg.jbPerm" },
    ],
    action: reviewPath("pll"),
  },
  { id: "s4-cross", stage: 4, steps: 3, action: TIMER },
  { id: "s4-flow", stage: 4, steps: 3, action: TIMER },

  // Chặng 5: xuống dưới 20 giây
  { id: "s5-lookahead", stage: 5, steps: 4, action: TIMER },
  {
    id: "s5-backslots",
    stage: 5,
    steps: 3,
    algs: [
      { name: "Back right", alg: "R' U' R", noteKey: "learn.alg.backRight" },
      { name: "Back left", alg: "L U L'", noteKey: "learn.alg.backLeft" },
    ],
    action: PLAY,
  },
  { id: "s5-oll", stage: 5, steps: 3, action: reviewPath("oll") },
  { id: "s5-review", stage: 5, steps: 4, action: TIMER },

  // Chặng 6: xuống dưới 15 giây
  { id: "s6-inspect", stage: 6, steps: 3, action: TIMER },
  { id: "s6-xcross", stage: 6, steps: 3, action: SOLVE_TAB },
  { id: "s6-slots", stage: 6, steps: 3, action: { href: KEYHOLE_EXERCISE_HREF, labelKey: "learn.keyhole.open" } },
  {
    id: "s6-wv",
    stage: 6,
    steps: 3,
    algs: [
      { name: "WV 1", alg: "L' U2 R U R' U2 L", noteKey: "learn.alg.wv" },
      { name: "WV 2", alg: "R U' R' U' R U R' U R U2 R'", noteKey: "learn.alg.wv" },
    ],
    action: REVIEW,
  },
  {
    id: "s6-coll",
    stage: 6,
    steps: 3,
    algs: [
      { name: "COLL H (1)", alg: "R U R' U R U' R' U R U2 R'", noteKey: "learn.alg.collH" },
      { name: "COLL H (2)", alg: "R U R' U R U L' U R' U' L", noteKey: "learn.alg.collH" },
    ],
    action: REVIEW,
  },
];

// Lộ trình 2×2: chỉ có góc, giữ một góc làm mốc nên chỉ cần R, U, F.
export const TWO_LESSONS: readonly LearnLesson[] = [
  // Chặng 0: làm quen
  { id: "p2-intro", stage: 0, steps: 4, action: { href: "/play", labelKey: "learn.action.play" } },
  {
    id: "p2-notation",
    stage: 0,
    steps: 3,
    demo: "222",
    algs: [
      { name: "R", alg: "R" },
      { name: "U", alg: "U" },
      { name: "F", alg: "F" },
    ],
  },

  // Chặng 1: phương pháp cơ bản, ba bước
  {
    id: "p2-layer1",
    stage: 1,
    steps: 4,
    demo: "222",
    algs: [{ name: "Sexy move", alg: "R U R' U'", noteKey: "learn.alg.trigger" }],
    action: SOLVE_TWO,
  },
  {
    id: "p2-orient",
    stage: 1,
    steps: 3,
    demo: "222",
    algs: [
      { name: "Sune", alg: "R U R' U R U2 R'", noteKey: "learn.alg.sune" },
      { name: "Anti-Sune", alg: "R U2 R' U' R U' R'", noteKey: "learn.alg.antiSune" },
    ],
    action: SOLVE_TWO,
  },
  {
    id: "p2-permute",
    stage: 1,
    steps: 4,
    demo: "222",
    algs: [
      { name: "T-perm", alg: "R U R' U' R' F R2 U' R' U' R U R' F'", noteKey: "learn.alg.twoAdjacent" },
      { name: "Y-perm", alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'", noteKey: "learn.alg.twoDiagonal" },
      { name: "A-perm", alg: "R' F R' B2 R F' R' B2 R2", noteKey: "learn.alg.aPerm" },
    ],
    action: SOLVE_TWO,
  },

  // Chặng 2: nâng cao
  { id: "p2-ortega", stage: 2, steps: 4, action: { href: "/timer", labelKey: "learn.action.timer" } },
  { id: "p2-cll", stage: 2, steps: 4, action: REVIEW_TWO },
  { id: "p2-eg", stage: 2, steps: 3, action: REVIEW_TWO },
];

// Lộ trình 4×4: Reduction (tâm, ghép cạnh, giải như 3×3, parity), rồi các hướng nâng cao.
export const FOUR_LESSONS: readonly LearnLesson[] = [
  // Chặng 0: làm quen
  { id: "p4-intro", stage: 0, steps: 4, action: { href: "/play", labelKey: "learn.action.play" } },
  {
    id: "p4-notation",
    stage: 0,
    steps: 4,
    demo: "444",
    algs: [
      { name: "Rw", alg: "Rw", noteKey: "learn.alg.wide" },
      { name: "2R", alg: "2R", noteKey: "learn.alg.inner" },
      { name: "3R", alg: "3R", noteKey: "learn.alg.inner3" },
      { name: "Uw'", alg: "Uw'", noteKey: "learn.alg.wide" },
    ],
  },

  // Chặng 1: Reduction
  {
    id: "p4-centers",
    stage: 1,
    steps: 4,
    demo: "444",
    algs: [
      { name: "Center 3-cycle", alg: "2R U 2R' 2U 2R U' 2R' 2U'", noteKey: "learn.alg.centerCycle" },
      { name: "Center 3-cycle (F)", alg: "2R U 2R' 2F 2R U' 2R' 2F'", noteKey: "learn.alg.centerCycle" },
    ],
    action: SOLVE_FOUR,
  },
  {
    id: "p4-edges",
    stage: 1,
    steps: 4,
    demo: "444",
    algs: [
      { name: "Wing 3-cycle", alg: "R U 2R U' R' U 2R' U'", noteKey: "learn.alg.wingCycle" },
      { name: "Wing 3-cycle (U)", alg: "R U R' 2U R U' R' 2U'", noteKey: "learn.alg.wingCycle" },
    ],
    action: SOLVE_FOUR,
  },
  { id: "p4-three", stage: 1, steps: 3, action: SOLVE_FOUR },
  {
    id: "p4-parity",
    stage: 1,
    steps: 4,
    demo: "444",
    algs: [
      { name: "OLL parity", alg: "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'", noteKey: "learn.alg.ollParity" },
      { name: "PLL parity", alg: "2R2 U2 2R2 Uw2 2R2 2U2", noteKey: "learn.alg.pllParity" },
    ],
    action: SOLVE_FOUR,
  },

  // Chặng 2: nâng cao
  { id: "p4-advanced", stage: 2, steps: 4, action: { href: "/timer", labelKey: "learn.action.timer" } },
  { id: "p4-yau", stage: 2, steps: 5, action: SOLVE_YAU },
  { id: "p4-hoya", stage: 2, steps: 5, action: SOLVE_HOYA },
  {
    id: "p4-bld",
    stage: 2,
    steps: 6,
    demo: "444",
    algs: [{ name: "Parity (góc + wing)", alg: "Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2", noteKey: "learn.alg.bldParity" }],
    action: SOLVE_BLD,
  },
  { id: "p4-parity-review", stage: 2, steps: 3, action: REVIEW_FOUR },
  { id: "p4-speed", stage: 2, steps: 4, action: { href: "/timer", labelKey: "learn.action.timer" } },
];

// Lộ trình 5×5: Reduction (tâm X và T, ghép cạnh quanh cạnh giữa, giải như 3×3, parity), rồi Yau, Hoya và BLD.
export const FIVE_LESSONS: readonly LearnLesson[] = [
  // Chặng 0: làm quen
  { id: "p5-intro", stage: 0, steps: 4, action: SOLVE_FIVE },
  {
    id: "p5-notation",
    stage: 0,
    steps: 4,
    demo: "555",
    algs: [
      { name: "Rw", alg: "Rw", noteKey: "learn.alg.wide" },
      { name: "2R", alg: "2R", noteKey: "learn.alg.inner" },
      { name: "3R", alg: "3R", noteKey: "learn.alg.inner3" },
      { name: "3Rw", alg: "3Rw", noteKey: "learn.alg.wide3" },
    ],
  },

  // Chặng 1: Reduction
  {
    id: "p5-centers",
    stage: 1,
    steps: 4,
    demo: "555",
    algs: [
      { name: "X-center 3-cycle", alg: "R 2U R' 2D R 2U' R' 2D'", noteKey: "learn.alg.xCenterCycle" },
      { name: "T-center 3-cycle", alg: "Rw2 U2 Rw2 2F2 Rw2 U2 Rw2 2F2", noteKey: "learn.alg.tCenterCycle" },
    ],
    action: SOLVE_FIVE,
  },
  {
    id: "p5-edges",
    stage: 1,
    steps: 4,
    demo: "555",
    algs: [
      { name: "Wing 3-cycle", alg: "R U R' 2U R U' R' 2U'", noteKey: "learn.alg.wingCycle" },
      { name: "Midge 3-cycle", alg: "Rw2 U2 Rw2 F2 Rw2 U2 Rw2 F2", noteKey: "learn.alg.midgeCycle" },
    ],
    action: SOLVE_FIVE,
  },
  { id: "p5-three", stage: 1, steps: 3, action: SOLVE_FIVE },
  {
    id: "p5-parity",
    stage: 1,
    steps: 4,
    demo: "555",
    algs: [{ name: "Edge parity", alg: "Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2", noteKey: "learn.alg.fiveParity" }],
    action: SOLVE_FIVE,
  },

  // Chặng 2: nâng cao
  { id: "p5-advanced", stage: 2, steps: 4, action: { href: "/timer", labelKey: "learn.action.timer" } },
  { id: "p5-yau", stage: 2, steps: 5, action: SOLVE_YAU_FIVE },
  { id: "p5-hoya", stage: 2, steps: 5, action: SOLVE_HOYA_FIVE },
  {
    id: "p5-bld",
    stage: 2,
    steps: 6,
    demo: "555",
    algs: [
      { name: "X-center 3-cycle", alg: "R 2U R' 2D R 2U' R' 2D'", noteKey: "learn.alg.xCenterCycle" },
      { name: "Midge 3-cycle", alg: "Rw2 U2 Rw2 F2 Rw2 U2 Rw2 F2", noteKey: "learn.alg.midgeCycle" },
    ],
    action: SOLVE_BLD_FIVE,
  },
  { id: "p5-review", stage: 2, steps: 3, action: REVIEW_FIVE },
  { id: "p5-speed", stage: 2, steps: 4, action: { href: "/timer", labelKey: "learn.action.timer" } },
];

// Lộ trình 6×6: Reduction cho khối chẵn (không có tâm cố định, hai loại wing), rồi Yau, Hoya và BLD.
export const SIX_LESSONS: readonly LearnLesson[] = [
  // Chặng 0: làm quen
  { id: "p6-intro", stage: 0, steps: 4, action: SOLVE_SIX },
  {
    id: "p6-notation",
    stage: 0,
    steps: 4,
    demo: "666",
    algs: [
      { name: "Rw", alg: "Rw", noteKey: "learn.alg.wide" },
      { name: "2R", alg: "2R", noteKey: "learn.alg.inner" },
      { name: "3R", alg: "3R", noteKey: "learn.alg.inner3" },
      { name: "3Rw", alg: "3Rw", noteKey: "learn.alg.wide3" },
    ],
  },

  // Chặng 1: Reduction
  {
    id: "p6-centers",
    stage: 1,
    steps: 4,
    demo: "666",
    algs: [
      { name: "Centre 3-cycle", alg: "R 2U R' 3U R 2U' R' 3U'", noteKey: "learn.alg.sixCenterCycle" },
      { name: "Centre 3-cycle (wide)", alg: "R 2U R' 4U R 2U' R' 4U'", noteKey: "learn.alg.sixCenterCycleWide" },
    ],
    action: SOLVE_SIX,
  },
  {
    id: "p6-edges",
    stage: 1,
    steps: 4,
    demo: "666",
    algs: [
      { name: "Wing 3-cycle (outer)", alg: "R U R' 2U R U' R' 2U'", noteKey: "learn.alg.sixWingOuter" },
      { name: "Wing 3-cycle (inner)", alg: "R U R' 3U R U' R' 3U'", noteKey: "learn.alg.sixWingInner" },
    ],
    action: SOLVE_SIX,
  },
  { id: "p6-three", stage: 1, steps: 3, action: SOLVE_SIX },
  {
    id: "p6-parity",
    stage: 1,
    steps: 4,
    demo: "666",
    algs: [
      {
        name: "OLL parity",
        alg: "3Rw U2 x 3Rw U2 3Rw U2 3Rw' U2 3Lw U2 3Rw' U2 3Rw U2 3Rw' U2 3Rw'",
        noteKey: "learn.alg.sixParity",
      },
    ],
    action: SOLVE_SIX,
  },

  // Chặng 2: nâng cao
  { id: "p6-advanced", stage: 2, steps: 4, action: { href: "/timer", labelKey: "learn.action.timer" } },
  { id: "p6-yau", stage: 2, steps: 5, action: SOLVE_YAU_SIX },
  { id: "p6-hoya", stage: 2, steps: 5, action: SOLVE_HOYA_SIX },
  {
    id: "p6-bld",
    stage: 2,
    steps: 6,
    demo: "666",
    algs: [
      { name: "Centre 3-cycle", alg: "R 2U R' 3U R 2U' R' 3U'", noteKey: "learn.alg.sixCenterCycle" },
      { name: "Wing 3-cycle (outer)", alg: "R U R' 2U R U' R' 2U'", noteKey: "learn.alg.sixWingOuter" },
    ],
    action: SOLVE_BLD_SIX,
  },
  { id: "p6-speed", stage: 2, steps: 4, action: { href: "/timer", labelKey: "learn.action.timer" } },
];

// Lộ trình 7×7: Reduction cho khối lẻ lớn (tâm cố định, cạnh giữa, hai loại wing, sáu loại tâm), rồi Yau, Hoya và BLD.
export const SEVEN_LESSONS: readonly LearnLesson[] = [
  // Chặng 0: làm quen
  { id: "p7-intro", stage: 0, steps: 4, action: SOLVE_SEVEN },
  {
    id: "p7-notation",
    stage: 0,
    steps: 4,
    demo: "777",
    algs: [
      { name: "Rw", alg: "Rw", noteKey: "learn.alg.wide" },
      { name: "3Rw", alg: "3Rw", noteKey: "learn.alg.wide3" },
      { name: "3R", alg: "3R", noteKey: "learn.alg.sevenInner3" },
      { name: "4R", alg: "4R", noteKey: "learn.alg.sevenMiddle" },
    ],
  },

  // Chặng 1: Reduction
  {
    id: "p7-centers",
    stage: 1,
    steps: 4,
    demo: "777",
    algs: [
      { name: "Outer X-centre 3-cycle", alg: "R 2U R' 2D R 2U' R' 2D'", noteKey: "learn.alg.sevenXOuter" },
      { name: "Inner X-centre 3-cycle", alg: "R 3U R' 3D R 3U' R' 3D'", noteKey: "learn.alg.sevenXInner" },
      { name: "Oblique 3-cycle", alg: "R 2U R' 3U R 2U' R' 3U'", noteKey: "learn.alg.sevenOblique" },
      { name: "T-centre 3-cycle", alg: "R 2U R' 4U R 2U' R' 4U'", noteKey: "learn.alg.sevenTCenter" },
    ],
    action: SOLVE_SEVEN,
  },
  {
    id: "p7-edges",
    stage: 1,
    steps: 4,
    demo: "777",
    algs: [
      { name: "Wing 3-cycle (outer)", alg: "R U R' 2U R U' R' 2U'", noteKey: "learn.alg.sevenWingOuter" },
      { name: "Wing 3-cycle (inner)", alg: "R U R' 3U R U' R' 3U'", noteKey: "learn.alg.sevenWingInner" },
      { name: "Midge 3-cycle", alg: "4R U2 4R' U2", noteKey: "learn.alg.sevenMidgeCycle" },
    ],
    action: SOLVE_SEVEN,
  },
  { id: "p7-three", stage: 1, steps: 3, action: SOLVE_SEVEN },
  {
    id: "p7-parity",
    stage: 1,
    steps: 4,
    demo: "777",
    algs: [
      { name: "Edge parity (outer)", alg: "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2", noteKey: "learn.alg.sevenParityOuter" },
      { name: "Edge parity (inner)", alg: "3R2 B2 U2 3L U2 3R' U2 3R U2 F2 3R F2 3L' B2 3R2", noteKey: "learn.alg.sevenParityInner" },
    ],
    action: SOLVE_SEVEN,
  },

  // Chặng 2: nâng cao
  { id: "p7-advanced", stage: 2, steps: 4, action: { href: "/timer", labelKey: "learn.action.timer" } },
  { id: "p7-yau", stage: 2, steps: 5, action: SOLVE_YAU_SEVEN },
  { id: "p7-hoya", stage: 2, steps: 5, action: SOLVE_HOYA_SEVEN },
  {
    id: "p7-bld",
    stage: 2,
    steps: 6,
    demo: "777",
    algs: [
      { name: "Outer X-centre 3-cycle", alg: "R 2U R' 2D R 2U' R' 2D'", noteKey: "learn.alg.sevenXOuter" },
      { name: "Wing 3-cycle (outer)", alg: "R U R' 2U R U' R' 2U'", noteKey: "learn.alg.sevenWingOuter" },
      { name: "Midge 3-cycle", alg: "4R U2 4R' U2", noteKey: "learn.alg.sevenMidgeCycle" },
    ],
    action: SOLVE_BLD_SEVEN,
  },
  { id: "p7-speed", stage: 2, steps: 4, action: { href: "/timer", labelKey: "learn.action.timer" } },
];

const eventStages = (basic: MilestoneKind, speed: MilestoneKind): readonly LearnStage[] => [
  { id: 0, milestone: "lessons" },
  { id: 1, milestone: basic },
  { id: 2, milestone: speed },
];

export const TRACK_STAGES: Record<TrackId, readonly LearnStage[]> = {
  "333": STAGES,
  "222": [
    { id: 0, milestone: "lessons" },
    { id: 1, milestone: "twoBasic" },
    { id: 2, milestone: "twoSpeed" },
  ],
  "444": [
    { id: 0, milestone: "lessons" },
    { id: 1, milestone: "fourBasic" },
    { id: 2, milestone: "fourSpeed" },
  ],
  "555": [
    { id: 0, milestone: "lessons" },
    { id: 1, milestone: "fiveBasic" },
    { id: 2, milestone: "fiveSpeed" },
  ],
  "666": [
    { id: 0, milestone: "lessons" },
    { id: 1, milestone: "sixBasic" },
    { id: 2, milestone: "sixSpeed" },
  ],
  "777": [
    { id: 0, milestone: "lessons" },
    { id: 1, milestone: "sevenBasic" },
    { id: 2, milestone: "sevenSpeed" },
  ],
  "333oh": eventStages("ohBasic", "ohSpeed"),
  "333bf": eventStages("bfBasic", "bfSpeed"),
  "333fm": eventStages("lessons", "lessons"),
  "333mbf": eventStages("lessons", "lessons"),
  "444bf": eventStages("bf4Basic", "bf4Speed"),
  "555bf": eventStages("bf5Basic", "bf5Speed"),
  pyram: eventStages("pyBasic", "pySpeed"),
  skewb: eventStages("skBasic", "skSpeed"),
  minx: eventStages("mxBasic", "mxSpeed"),
  fto: eventStages("ftBasic", "ftSpeed"),
  sq1: eventStages("sqBasic", "sqSpeed"),
  clock: eventStages("ckBasic", "ckSpeed"),
};

const TRACK_LESSONS: Record<TrackId, readonly LearnLesson[]> = {
  "333": LESSONS,
  "222": TWO_LESSONS,
  "444": FOUR_LESSONS,
  "555": FIVE_LESSONS,
  "666": SIX_LESSONS,
  "777": SEVEN_LESSONS,
  "333oh": OH_LESSONS,
  "333bf": BLD_LESSONS,
  "333fm": FMC_LESSONS,
  "333mbf": MULTI_BLD_LESSONS,
  "444bf": FOUR_BLD_LESSONS,
  "555bf": FIVE_BLD_LESSONS,
  pyram: PYRAMINX_LESSONS,
  skewb: SKEWB_LESSONS,
  minx: MEGAMINX_LESSONS,
  fto: FTO_LESSONS,
  sq1: SQUARE_ONE_LESSONS,
  clock: CLOCK_LESSONS,
};

/** Mọi bài của mọi loại khối (id không trùng nhau). */
export const ALL_LESSONS: readonly LearnLesson[] = TRACKS.flatMap(track => TRACK_LESSONS[track]);

export const lessonsOfTrack = (track: TrackId): readonly LearnLesson[] => TRACK_LESSONS[track];

export const lessonsOfStage = (stage: StageId, track: TrackId = "333"): LearnLesson[] =>
  lessonsOfTrack(track).filter(lesson => lesson.stage === stage);

/** Khoá i18n tiền tố của chặng: 3×3 giữ `learn.stage.<n>`, loại khối khác dùng `learn.stage.<loại>.<n>`. */
export const stageKey = (track: TrackId, stage: StageId) =>
  track === "333" ? `learn.stage.${stage}` : `learn.stage.${track}.${stage}`;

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
