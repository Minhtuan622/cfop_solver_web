import { invertAlgorithm, parseFastMoves } from "@/lib/fastCube";

/**
 * Chế độ luyện của bấm giờ 3×3: thay vì scramble ngẫu nhiên cả khối, chọn một loại case
 * (OLL, PLL, ZBLL…) rồi app random một case trong loại đó để bạn bấm giờ và giải.
 */
export const PRACTICE_KINDS = ["f2l", "oll", "pll", "coll", "ollcp", "zbll", "1lll"] as const;
export type PracticeKind = (typeof PRACTICE_KINDS)[number];
export type PracticeSelection = "standard" | PracticeKind;

export type PracticeCase = { id: string; name: string; algorithm: string };
export type PracticeDraw = { kind: PracticeKind; caseId: string; caseName: string; algorithm: string; auf: number; scramble: string };

export function isPracticeKind(value: unknown): value is PracticeKind {
  return typeof value === "string" && (PRACTICE_KINDS as readonly string[]).includes(value);
}

/** Direct-family IDs whose catalog remains lazy. */
export type DirectPracticeKind = "zbll" | "1lll";
export const directPracticeKind = (tag: unknown): DirectPracticeKind | null =>
  typeof tag !== "string" ? null :
  /^ZBLL[A-Z]+-\d+$/i.test(tag) ? "zbll" : /^1LLL-\d{2}-\d+$/i.test(tag) ? "1lll" : null;

const AUF = ["", "U", "U2", "U'"] as const;

/** Same concrete scramble construction as drawPractice, not a guessed case
 * from a manually edited tag. Accept notation formatting, not a different
 * sequence that happens to reach an equivalent state. */
export function matchesGeneratedPracticeScramble(scramble: string, algorithm: string): boolean {
  const normalized = parseFastMoves(scramble).join(" ");
  const inverse = invertAlgorithm(algorithm);
  return AUF.some(auf => normalized === [inverse, auf].filter(Boolean).join(" "));
}

/** Nhãn tag gắn vào lượt giải luyện, ví dụ `OLL-21`, để lọc trong Lịch sử. */
export function practiceTag(draw: Pick<PracticeDraw, "caseId">) {
  return draw.caseId.slice(0, 40);
}

const cache = new Map<PracticeKind, Promise<readonly PracticeCase[]>>();

/** Nạp danh sách case của một loại. Dữ liệu lớn (ZBLL, 1LLL) chỉ nạp khi người dùng chọn. */
export function loadPracticeCases(kind: PracticeKind): Promise<readonly PracticeCase[]> {
  let pending = cache.get(kind);
  if (!pending) {
    pending = (async () => {
      if (kind === "zbll" || kind === "1lll") {
        const data = await import("@/features/last-layer/lib/directCaseCatalogData");
        const rows = kind === "zbll" ? data.ZBLL_DIRECT_CASES : data.ONE_LLL_DIRECT_CASES;
        return rows.map(row => ({ id: row.id, name: row.id, algorithm: row.algorithm }));
      }
      const data = await import("@/features/cfop/lib/cfopCatalogData");
      return data.CFOP_CASES.filter(row => row.family === kind).map(row => ({ id: row.id, name: row.name, algorithm: row.algorithm }));
    })();
    cache.set(kind, pending);
    pending.catch(() => cache.delete(kind));
  }
  return pending;
}

/**
 * Chọn ngẫu nhiên một case và AUF trước khi giải. Scramble = nghịch đảo công thức của case rồi thêm AUF,
 * nên giải được bằng đúng công thức đó (cộng một AUF). Không lặp lại case vừa ra khi còn lựa chọn khác.
 */
export function drawPractice(kind: PracticeKind, cases: readonly PracticeCase[], options: { random?: () => number; avoidId?: string; exactId?: string | null } = {}): PracticeDraw {
  const random = options.random ?? Math.random;
  const pool = options.exactId ? cases.filter(item => item.id === options.exactId) : cases.length > 1 && options.avoidId ? cases.filter(item => item.id !== options.avoidId) : cases;
  if (!pool.length) throw new Error("Không có trường hợp nào để luyện.");
  const picked = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  const auf = Math.min(3, Math.floor(random() * 4));
  const scramble = [invertAlgorithm(picked.algorithm), AUF[auf]].filter(Boolean).join(" ");
  return { kind, caseId: picked.id, caseName: picked.name, algorithm: picked.algorithm, auf, scramble };
}
