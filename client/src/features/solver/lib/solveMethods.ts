/**
 * Bảng đăng ký phương pháp giải 3×3 của trang Giải.
 *
 * Màn "Chọn phương pháp", bước nhập, bước "Làm theo" và link chia sẻ đều đọc từ đây, nên
 * thêm một phương pháp mới KHÔNG phải sửa `Home.tsx`:
 *
 * 1. `engine: "puzzle"`: đăng ký bộ giải trong `features/puzzle-solver/lib/puzzleSolve.ts`
 *    (`OTHER_PUZZLES`, `inPicker: false` nếu muốn chỉ hiện ở màn Chọn phương pháp), có thể trả
 *    `phases` để thẻ "Làm theo" chia theo giai đoạn (tên giai đoạn dịch bằng khoá `phase.<tên>`).
 *    Không có `phases` thì lời giải được chia nhóm nước.
 * 2. Thêm một dòng vào `SOLVE_METHODS` dưới đây.
 * 3. Thêm chuỗi `solveMethod.<id>.label`, `.hint`, `.badge` (nếu có) vào `lib/i18n/solver.ts`.
 *
 * Mọi phương pháp trong bảng đều có thẻ ở màn Chọn phương pháp, kể cả `flow: "legacy"` (BLD).
 *
 * `engine: "cfop"` là bộ giải CFOP tích hợp (báo cáo OLL/PLL, cài đặt F2L...) và `engine: "bld"`
 * là giao diện memo 3-Style; hai loại này có phần hiển thị riêng nên chỉ dùng cho phương pháp đó.
 */
export type SolveEngineKind = "cfop" | "puzzle" | "bld";

export type SolveMethod = {
  id: string;
  engine: SolveEngineKind;
  /** `engine: "puzzle"`: mã bộ giải trong `OTHER_PUZZLES` (ví dụ "333roux"). */
  puzzleId?: string;
  /** `wizard`: ba màn Chọn, Nhập, Làm theo. `legacy`: chọn ở màn Chọn rồi dùng giao diện riêng (hiện chỉ BLD). */
  flow: "wizard" | "legacy";
  labelKey: string;
  hintKey: string;
  badgeKey?: string;
  /** Phương pháp được chọn sẵn cho người mới. */
  recommended?: boolean;
  /** `k=` trong link chia sẻ. */
  shareKind: string;
  /** Giá trị trong danh sách loại khối của giao diện cũ (`PuzzleKindPicker`). */
  choice: string;
};

export const SOLVE_METHODS: readonly SolveMethod[] = [
  {
    id: "lbl",
    engine: "puzzle",
    puzzleId: "333lbl",
    flow: "wizard",
    labelKey: "solveMethod.lbl.label",
    hintKey: "solveMethod.lbl.hint",
    badgeKey: "solveMethod.lbl.badge",
    shareKind: "333lbl",
    choice: "333lbl",
  },
  {
    id: "cfop",
    engine: "cfop",
    flow: "wizard",
    labelKey: "solveMethod.cfop.label",
    hintKey: "solveMethod.cfop.hint",
    badgeKey: "solveMethod.cfop.badge",
    recommended: true,
    shareKind: "cfop",
    choice: "cfop",
  },
  {
    id: "roux",
    engine: "puzzle",
    puzzleId: "333roux",
    flow: "wizard",
    labelKey: "solveMethod.roux.label",
    hintKey: "solveMethod.roux.hint",
    shareKind: "333roux",
    choice: "333roux",
  },
  {
    id: "fm",
    engine: "puzzle",
    puzzleId: "333fm",
    flow: "wizard",
    labelKey: "solveMethod.fm.label",
    hintKey: "solveMethod.fm.hint",
    badgeKey: "solveMethod.fm.badge",
    shareKind: "fm",
    choice: "fm",
  },
  {
    id: "bld",
    engine: "bld",
    flow: "legacy",
    labelKey: "solveMethod.bld.label",
    hintKey: "solveMethod.bld.hint",
    shareKind: "bld",
    choice: "bld",
  },
];

export const DEFAULT_SOLVE_METHOD_ID =
  SOLVE_METHODS.find(method => method.recommended)?.id ?? SOLVE_METHODS[0]!.id;

export const wizardMethods = (): SolveMethod[] =>
  SOLVE_METHODS.filter(method => method.flow === "wizard");

export const legacyMethods = (): SolveMethod[] =>
  SOLVE_METHODS.filter(method => method.flow === "legacy");

export const solveMethodById = (id: string): SolveMethod =>
  SOLVE_METHODS.find(method => method.id === id) ??
  SOLVE_METHODS.find(method => method.id === DEFAULT_SOLVE_METHOD_ID)!;

export const solveMethodByShareKind = (kind: string): SolveMethod | undefined =>
  SOLVE_METHODS.find(method => method.shareKind === kind);

export const solveMethodByChoice = (choice: string): SolveMethod | undefined =>
  SOLVE_METHODS.find(method => method.choice === choice);

/** Mã bộ giải `puzzle` đã được một phương pháp của màn Chọn phương pháp sử dụng. */
export const isMethodPuzzle = (puzzleId: string): boolean =>
  SOLVE_METHODS.some(method => method.puzzleId === puzzleId);
