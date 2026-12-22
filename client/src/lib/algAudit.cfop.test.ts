import { describe, expect, it } from "vitest";
import { CFOP_CATALOG } from "@/features/cfop/lib/cfopCatalog";
import { listLastLayerDirectCases } from "@/features/last-layer/lib/directCaseCatalog";
import { applyFastMoves, invertAlgorithm, SOLVED_FAST_STATE } from "@/lib/fastCube";

/*
 * Kiểm mọi công thức 3×3 bằng mô hình khối: thế của case là đảo công thức từ khối đã giải, và thế đó phải đúng
 * với tên bộ, tên nhóm của case (không chỉ "công thức giải được hình do chính nó sinh ra").
 */
const FACES = "URFDLB";
const CENTERS = [4, 13, 22, 31, 40, 49];
const SIDES = [9, 18, 36, 45];
const LOWER = [...Array.from({ length: 9 }, (_, i) => 27 + i), ...SIDES.flatMap(face => [3, 4, 5, 6, 7, 8].map(i => face + i))];
const LAST_LAYER = [...Array.from({ length: 9 }, (_, i) => i), ...SIDES.flatMap(face => [face, face + 1, face + 2])];
const AUF = ["", "U", "U2", "U'"];

/** Đổi màu thành tên mặt đang giữ tâm màu đó, để mọi phép so không phụ thuộc hướng cầm. */
const relative = (state: string) => {
  const face = new Map(CENTERS.map((center, index) => [state[center]!, FACES[index]!]));
  return Array.from(state, colour => face.get(colour)!).join("");
};
const caseState = (algorithm: string, pre = "", post = "") =>
  relative(applyFastMoves(SOLVED_FAST_STATE, `${pre} ${invertAlgorithm(algorithm)} ${post}`));
const keepsF2L = (state: string) => LOWER.every(i => state[i] === FACES[Math.floor(i / 9)]);
const smallest = (values: string[]) => values.sort()[0]!;
/** Hình định hướng tầng cuối, không tính AUF. */
const ollMask = (algorithm: string) =>
  smallest(AUF.map(turn => { const state = caseState(algorithm, "", turn); return LAST_LAYER.map(i => (state[i] === "U" ? 1 : 0)).join(""); }));
/** Cả tầng cuối, không tính AUF trước và sau. */
const llKey = (algorithm: string) => smallest(AUF.flatMap(pre => AUF.map(post => caseState(algorithm, pre, post))));
const CORNER_FACELETS = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11]];
const cornerKey = (algorithm: string) =>
  smallest(AUF.flatMap(pre => AUF.map(post => { const state = caseState(algorithm, pre, post); return CORNER_FACELETS.flat().map(i => state[i]).join(""); })));
const edgesOriented = (algorithm: string) => [1, 3, 5, 7].every(i => caseState(algorithm)[i] === "U");

const rows = (family: string) => CFOP_CATALOG.filter(row => row.family === family);
const zbll = listLastLayerDirectCases({ family: "zbll", limit: 2000 });
const oneLook = listLastLayerDirectCases({ family: "1lll", limit: 2000 });
const ollByNumber = new Map(rows("oll").map(row => [Number(row.id.match(/\d+/)![0]), ollMask(row.algorithm)]));
/** Nhóm góc của COLL và ZBLL ứng với số OLL chuẩn. */
const CORNER_GROUP_OLL: Record<string, number> = { H: 21, Pi: 22, U: 23, T: 24, L: 25, AS: 26, S: 27, Sune: 27 };

const F2L_SLOTS = ["FR", "FL", "BR", "BL"] as const;
/** Xoay cả khối để ô đang xét về FR; bốn ô của cùng một số case phải cho cùng một thế. */
const TURN_TO_FR = { FR: "", FL: "y'", BR: "y", BL: "y2" } as const;
const PAIR_PIECES = [[29, 26, 15], [23, 12]];
const ALL_PIECES = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25], [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
];
/** Chỗ nằm của cặp cần ghép (đã đưa về ô FR), không tính AUF. */
function pairKey(algorithm: string, slot: (typeof F2L_SLOTS)[number]) {
  const state = relative(applyFastMoves(caseState(algorithm), TURN_TO_FR[slot]));
  const wanted = PAIR_PIECES.map(piece => piece.map(i => FACES[Math.floor(i / 9)]).sort().join(""));
  return smallest(
    AUF.map(turn => {
      const turned = applyFastMoves(state, turn);
      const keep = new Set(ALL_PIECES.filter(piece => wanted.includes(piece.map(i => turned[i]).sort().join(""))).flat());
      return Array.from(turned, (colour, i) => (keep.has(i) ? colour : ".")).join("");
    }),
  );
}

const KNOWN_OLLCP_TWINS = ["01-1 01-3", "01-4 01-6", "20-1 20-3", "20-3 20-4", "20-4 20-6", "21-1 21-3", "21-4 21-6", "55-4 55-6", "56-4 56-6", "57-1 57-3"]
  .map(pair => pair.split(" ").map(id => `OLLCP-${id}`).join(" = "));

/** Các cặp 1LLL đang trùng thế (cùng một case dưới hai mã). Gộp được cặp nào thì xoá khỏi đây. */
const KNOWN_1LLL_TWINS = "03-008=03-009 06-003=06-004 07-018=07-019 12-009=12-010 13-002=13-003 13-003=13-004 17-002=17-003 17-007=17-008 18-006=18-007 19-013=19-014 28-003=28-004 28-007=28-008 28-013=28-014 30-001=30-002 30-009=30-010 30-019=30-020 33-001=33-002 33-007=33-008 33-035=33-036 33-037=33-038 34-001=34-002 34-004=34-005 34-006=34-008 34-011=34-012 34-014=34-015 34-022=34-023 34-029=34-030 34-030=34-031 35-003=35-004 38-002=38-003 39-009=39-010 44-003=44-004 45-010=45-011 45-032=45-033 46-006=46-007 46-010=46-011 47-001=47-002 54-005=54-006 55-003=55-004 55-005=55-006 55-007=55-008 55-017=55-018 55-020=55-022 55-033=55-035 55-046=55-047 56-024=56-025 56-028=56-029 57-011=57-013 57-015=57-016 57-022=57-023 57-031=57-032 57-033=57-034"
  .split(" ")
  .map(pair => pair.split("=").map(id => `1LLL-${id}`).join(" = "));

describe("kiểm định mọi công thức 3×3", () => {
  it("mọi case tầng cuối giữ nguyên hai tầng đầu", () => {
    const bad = [...CFOP_CATALOG.filter(row => row.family !== "f2l"), ...zbll, ...oneLook]
      .filter(row => !keepsF2L(caseState(row.algorithm)))
      .map(row => `${row.id}: ${row.algorithm}`);
    expect(bad).toEqual([]);
  });

  it("OLLCP và 1LLL đúng hình OLL mang số của nó", () => {
    const bad = [...rows("ollcp"), ...oneLook]
      .filter(row => ollMask(row.algorithm) !== ollByNumber.get(Number(row.id.match(/(?:OLLCP|1LLL)-(\d+)/)![1])))
      .map(row => `${row.id}: ${row.algorithm}`);
    expect(bad).toEqual([]);
  });

  it("COLL và ZBLL: cạnh đã định hướng và góc đúng dạng của nhóm", () => {
    const bad = [...rows("coll"), ...zbll]
      .filter(row => {
        const group = row.id.startsWith("ZBLL") ? row.id.slice(4).split("-")[0]! : row.id.split("-")[1]!;
        const cornersOnly = (mask: string) => mask; // cạnh đã định hướng nên mặt nạ chỉ còn khác ở góc
        return !edgesOriented(row.algorithm) || cornersOnly(ollMask(row.algorithm)) !== ollByNumber.get(CORNER_GROUP_OLL[group]!);
      })
      .map(row => `${row.id}: ${row.algorithm}`);
    expect(bad).toEqual([]);
  });

  it("các case trong cùng bộ không trùng nhau", () => {
    const duplicates = (list: readonly { id: string; algorithm: string }[], key: (algorithm: string) => string) => {
      const seen = new Map<string, string>();
      return list.flatMap(row => {
        const value = key(row.algorithm);
        const other = seen.get(value);
        seen.set(value, row.id);
        return other ? [`${other} = ${row.id}`] : [];
      });
    };
    expect(duplicates(rows("coll"), cornerKey)).toEqual([]);
    // OLL đối xứng có ít hơn 6 hoán vị góc nên bộ OLLCP có vài cặp trùng thế (hai công thức cho một thế). Không được thêm cặp mới.
    expect(duplicates(rows("ollcp"), llKey)).toEqual(KNOWN_OLLCP_TWINS);
    expect(duplicates(oneLook, llKey)).toEqual(KNOWN_1LLL_TWINS);
    expect(duplicates(zbll, llKey)).toEqual([]);
  });

  it("F2L cùng số ở bốn ô là cùng một case nhìn từ bốn phía", () => {
    const byNumber = new Map<string, Map<string, string>>();
    for (const row of rows("f2l")) {
      const number = row.id.match(/^F2L-(\d+)/)![1]!;
      const slot = (row.id.split("-")[2] ?? "FR") as (typeof F2L_SLOTS)[number];
      byNumber.set(number, (byNumber.get(number) ?? new Map()).set(slot, pairKey(row.algorithm, slot)));
    }
    const bad = Array.from(byNumber).flatMap(([number, slots]) =>
      F2L_SLOTS.filter(slot => slots.get(slot) !== slots.get("FR")).map(slot => `F2L-${number} ${slot}`),
    );
    expect(byNumber.size).toBe(41);
    expect(bad).toEqual([]);
  });
});
