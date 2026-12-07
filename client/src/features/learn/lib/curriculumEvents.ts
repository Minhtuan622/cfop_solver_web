import type { LearnAlg, LearnLesson, LessonAction } from "./curriculum";

/**
 * Lộ trình của các event WCA ngoài 2×2 đến 7×7: 3×3 OH, BLD (3×3, 4×4, 5×5), MBLD, FMC, Pyraminx,
 * Skewb, Megaminx, FTO, Square-1 và Clock. Chữ của bài nằm trong `lib/i18n/learnEvents.ts`; số `steps`
 * phải khớp số bước ở đó (test kiểm).
 */
const solveSample = (kind: string, scramble: string, labelKey: string): LessonAction => ({
  href: `/learn/solve?k=${kind}&s=${encodeURIComponent(scramble)}`,
  labelKey,
});
const review = (lane: string, labelKey: string): LessonAction => ({ href: `/learn/review?lane=${lane}`, labelKey });
const TIMER: LessonAction = { href: "/timer", labelKey: "learn.action.timerEvent" };
const PLAY: LessonAction = { href: "/play", labelKey: "learn.action.play" };

const SOLVE_PYRAM = solveSample("pyram", "L' R' B U' R L U R U' r' l'", "learn.action.solvePyram");
const SOLVE_SKEWB = solveSample("skewb", "U L U B' L' R B' R' U L B", "learn.action.solveSkewb");
const SOLVE_MINX = solveSample(
  "minx",
  "R++ D++ R-- D++ R++ D++ R++ D++ R-- D-- U' R++ D++ R++ D++ R++ D-- R++ D-- R++ D-- U'",
  "learn.action.solveMinx"
);
const SOLVE_SQ1 = solveSample(
  "sq1",
  "(-5, 0) / (2, -1) / (1, -5) / (3, 0) / (-3, -3) / (-3, 0) / (5, 0) / (0, 3) / (-5, 2) / (-2, 2) / (0, 2) / (0, -1) / (-4, 0) / (-2, -1)",
  "learn.action.solveSq1"
);
const SOLVE_CLOCK = solveSample(
  "clock",
  "U1+ R1- D1+ L5+ ALL2- UR5+ DR2- DL3+ UL6+ y2 U2- R5+ D1+ L6+ ALL2+",
  "learn.action.solveClock"
);
const SOLVE_BLD = solveSample("bld", "R2 B R2 L D R' F B2 D F2 L B2 D2 L2 U2 R F2 R F2 L' Fw' Dw", "learn.action.solveBf");
const SOLVE_BLD_FOUR = solveSample("444bld", "R U R' F2 Rw U2 Fw' D L2 Uw B' Rw2 U F'", "learn.action.solveBld");
const SOLVE_BLD_FIVE = solveSample(
  "555bld",
  "R U R' F2 Rw U2 Fw' D L2 Uw B' 3Rw2 U F' 3Uw D2 Lw' B2 R2 U'",
  "learn.action.solveBldFive"
);
const REVIEW_BLD = review("bld", "learn.action.reviewBld");

const TWO_STEP_ALGS = {
  sune: { name: "Sune", alg: "R U R' U R U2 R'", noteKey: "learn.alg.sune" },
  tPerm: { name: "T-perm", alg: "R U R' U' R' F R2 U' R' U' R U R' F'", noteKey: "learn.alg.tPerm" },
  yPerm: { name: "Y-perm", alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'", noteKey: "learn.alg.yPerm2" },
  jbPerm: { name: "Jb-perm", alg: "R U R' F' R U R' U' R' F R2 U' R' U'", noteKey: "learn.alg.jbPerm" },
} satisfies Record<string, LearnAlg>;

export const OH_LESSONS: readonly LearnLesson[] = [
  { id: "oh-rules", stage: 0, steps: 3 },
  {
    id: "oh-grip",
    stage: 0,
    steps: 4,
    algs: [
      { name: "R U R' U'", alg: "R U R' U'", noteKey: "learn.alg.trigger" },
      { name: "R' F R F'", alg: "R' F R F'" },
    ],
  },
  { id: "oh-f2l", stage: 1, steps: 3, action: PLAY },
  {
    id: "oh-ll",
    stage: 1,
    steps: 4,
    algs: [TWO_STEP_ALGS.sune, TWO_STEP_ALGS.tPerm, TWO_STEP_ALGS.jbPerm],
  },
  { id: "oh-speed", stage: 2, steps: 3, action: TIMER },
];

export const BLD_LESSONS: readonly LearnLesson[] = [
  { id: "bf-rules", stage: 0, steps: 4 },
  { id: "bf-parts", stage: 0, steps: 4 },
  { id: "bf-speffz", stage: 0, steps: 4 },
  {
    id: "bf-op-edges",
    stage: 1,
    steps: 4,
    algs: [TWO_STEP_ALGS.tPerm],
    action: PLAY,
  },
  {
    id: "bf-op-corners",
    stage: 1,
    steps: 3,
    algs: [TWO_STEP_ALGS.yPerm],
    action: PLAY,
  },
  { id: "bf-memo", stage: 1, steps: 5 },
  { id: "bf-first", stage: 1, steps: 3, action: SOLVE_BLD },
  {
    id: "bf-3style",
    stage: 2,
    steps: 4,
    algs: [
      { name: "[R U R', D]", alg: "R U R' D R U' R' D'", noteKey: "learn.alg.commutatorCorners" },
      { name: "[M', U2]", alg: "M' U2 M U2", noteKey: "learn.alg.commutatorEdges" },
    ],
    action: REVIEW_BLD,
  },
  { id: "bf-reliable", stage: 2, steps: 3, action: TIMER },
];

export const FOUR_BLD_LESSONS: readonly LearnLesson[] = [
  { id: "b4-rules", stage: 0, steps: 3 },
  { id: "b4-pieces", stage: 0, steps: 3 },
  {
    id: "b4-exec",
    stage: 1,
    steps: 3,
    demo: "444",
    algs: [
      { name: "Center 3-cycle", alg: "2R U 2R' 2U 2R U' 2R' 2U'", noteKey: "learn.alg.centerCycle" },
      { name: "Wing 3-cycle", alg: "R U 2R U' R' U 2R' U'", noteKey: "learn.alg.wingCycle" },
    ],
    action: SOLVE_BLD_FOUR,
  },
  {
    id: "b4-parity",
    stage: 1,
    steps: 3,
    demo: "444",
    algs: [
      {
        name: "Parity (2 góc, 2 wing)",
        alg: "Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2",
        noteKey: "learn.alg.bldParity",
      },
    ],
  },
  { id: "b4-practice", stage: 2, steps: 3, action: SOLVE_BLD_FOUR },
];

export const FIVE_BLD_LESSONS: readonly LearnLesson[] = [
  { id: "b5-rules", stage: 0, steps: 3 },
  {
    id: "b5-pieces",
    stage: 0,
    steps: 3,
    demo: "555",
    algs: [
      { name: "X-center 3-cycle", alg: "R 2U R' 2D R 2U' R' 2D'", noteKey: "learn.alg.xCenterCycle" },
      { name: "Midge 3-cycle", alg: "Rw2 U2 Rw2 F2 Rw2 U2 Rw2 F2", noteKey: "learn.alg.midgeCycle" },
    ],
  },
  { id: "b5-exec", stage: 1, steps: 3, action: SOLVE_BLD_FIVE },
  { id: "b5-practice", stage: 2, steps: 3, action: SOLVE_BLD_FIVE },
];

export const MULTI_BLD_LESSONS: readonly LearnLesson[] = [
  { id: "mb-rules", stage: 0, steps: 4 },
  { id: "mb-prereq", stage: 0, steps: 3 },
  { id: "mb-memory", stage: 1, steps: 3 },
  { id: "mb-solve", stage: 1, steps: 3 },
  { id: "mb-strategy", stage: 2, steps: 4, action: TIMER },
];

export const FMC_LESSONS: readonly LearnLesson[] = [
  { id: "fm-rules", stage: 0, steps: 3 },
  { id: "fm-notation", stage: 0, steps: 3 },
  { id: "fm-eo", stage: 1, steps: 3 },
  { id: "fm-dr", stage: 1, steps: 3 },
  { id: "fm-finish", stage: 1, steps: 3 },
  { id: "fm-insertions", stage: 2, steps: 4 },
  { id: "fm-practice", stage: 2, steps: 3 },
];

export const PYRAMINX_LESSONS: readonly LearnLesson[] = [
  { id: "py-intro", stage: 0, steps: 4 },
  {
    id: "py-notation",
    stage: 0,
    steps: 3,
    demo: "pyram",
    algs: [
      { name: "R", alg: "R", noteKey: "learn.alg.pyVertexTurn" },
      { name: "U'", alg: "U'", noteKey: "learn.alg.pyVertexTurn" },
      { name: "r", alg: "r", noteKey: "learn.alg.pyTipTurn" },
    ],
  },
  { id: "py-start", stage: 1, steps: 3, action: SOLVE_PYRAM },
  {
    id: "py-edges",
    stage: 1,
    steps: 4,
    demo: "pyram",
    algs: [
      { name: "U R U' R'", alg: "U R U' R'", noteKey: "learn.alg.edgeCycle" },
      { name: "R U R' U'", alg: "R U R' U'", noteKey: "learn.alg.edgeCycle" },
      { name: "R' L R L'", alg: "R' L R L'", noteKey: "learn.alg.edgeCycleFlip" },
    ],
    action: SOLVE_PYRAM,
  },
  { id: "py-full", stage: 1, steps: 3, action: SOLVE_PYRAM },
  { id: "py-methods", stage: 2, steps: 4 },
  { id: "py-review", stage: 2, steps: 2, action: review("pyraminx", "learn.action.reviewPyram") },
  { id: "py-speed", stage: 2, steps: 3, action: TIMER },
];

export const SKEWB_LESSONS: readonly LearnLesson[] = [
  { id: "sk-intro", stage: 0, steps: 3 },
  {
    id: "sk-notation",
    stage: 0,
    steps: 3,
    demo: "skewb",
    algs: [
      { name: "R", alg: "R" },
      { name: "R U' R' U", alg: "R U' R' U", noteKey: "learn.alg.skTrigger" },
      { name: "U R U' R'", alg: "U R U' R'", noteKey: "learn.alg.skTrigger" },
    ],
  },
  { id: "sk-beginner", stage: 1, steps: 4, action: SOLVE_SKEWB },
  { id: "sk-full", stage: 1, steps: 2, action: SOLVE_SKEWB },
  { id: "sk-intermediate", stage: 2, steps: 3, action: review("skewb", "learn.action.reviewSkewb") },
  { id: "sk-advanced", stage: 2, steps: 3, action: review("skewb", "learn.action.reviewSkewb") },
];

export const MEGAMINX_LESSONS: readonly LearnLesson[] = [
  { id: "mx-intro", stage: 0, steps: 3 },
  {
    id: "mx-notation",
    stage: 0,
    steps: 3,
    demo: "minx",
    algs: [{ name: "R U R' U'", alg: "R U R' U'", noteKey: "learn.alg.mxTrigger" }],
  },
  { id: "mx-layers", stage: 1, steps: 4, action: SOLVE_MINX },
  { id: "mx-last", stage: 1, steps: 3, action: SOLVE_MINX },
  { id: "mx-advanced", stage: 2, steps: 3, action: TIMER },
];

export const FTO_LESSONS: readonly LearnLesson[] = [
  { id: "ft-intro", stage: 0, steps: 4 },
  {
    id: "ft-notation",
    stage: 0,
    steps: 4,
    demo: "fto",
    algs: [
      { name: "U", alg: "U", noteKey: "learn.alg.ftFace" },
      { name: "BL", alg: "BL", noteKey: "learn.alg.ftFace" },
      { name: "2BL", alg: "2BL", noteKey: "learn.alg.ftSlice" },
    ],
  },
  { id: "ft-method", stage: 1, steps: 4 },
  {
    id: "ft-edges",
    stage: 1,
    steps: 4,
    demo: "fto",
    algs: [{ name: "Edge 3-cycle", alg: "2BL 2BR' 2BL' 2BR F 2BR' 2BL 2BR 2BL' F'", noteKey: "learn.alg.ftEdgeCycle" }],
  },
  {
    id: "ft-triples",
    stage: 1,
    steps: 4,
    demo: "fto",
    algs: [
      { name: "Triple 3-cycle", alg: "BR' BL BR BL'", noteKey: "learn.alg.ftTripleCycle" },
      { name: "Triangle 3-cycle", alg: "BL' BR BL BR' 2BL BR BL' BR' BL 2BL'", noteKey: "learn.alg.ftTriangleCycle" },
    ],
  },
  { id: "ft-l3t", stage: 2, steps: 3, action: review("l3t", "learn.action.reviewFto") },
  { id: "ft-methods", stage: 2, steps: 4 },
  { id: "ft-speed", stage: 2, steps: 3, action: TIMER },
];

export const SQUARE_ONE_LESSONS: readonly LearnLesson[] = [
  { id: "sq-intro", stage: 0, steps: 3 },
  { id: "sq-notation", stage: 0, steps: 3, action: SOLVE_SQ1 },
  { id: "sq-shape", stage: 1, steps: 3, action: SOLVE_SQ1 },
  { id: "sq-separate", stage: 1, steps: 2, action: SOLVE_SQ1 },
  { id: "sq-permute", stage: 1, steps: 3, action: SOLVE_SQ1 },
  { id: "sq-advanced", stage: 2, steps: 3, action: review("sq1", "learn.action.reviewSq1") },
];

export const CLOCK_LESSONS: readonly LearnLesson[] = [
  { id: "ck-intro", stage: 0, steps: 3 },
  { id: "ck-notation", stage: 0, steps: 3, action: SOLVE_CLOCK },
  { id: "ck-method", stage: 1, steps: 4, action: SOLVE_CLOCK },
  { id: "ck-speed", stage: 2, steps: 3, action: TIMER },
];
