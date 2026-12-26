import { describe, expect, it } from "vitest";
import { applyFastMoves, invertAlgorithm, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { translate } from "@/lib/i18n";
import { GLOSSARY, LESSONS, STAGES, lessonsOfStage, type LearnAlg } from "./curriculum";

/** Trạng thái ngay trước khi chạy công thức (đảo công thức từ khối đã giải). */
const before = (alg: string) => applyFastMoves(SOLVED_FAST_STATE, invertAlgorithm(alg));
const algOf = (lessonId: string, name: string): LearnAlg =>
  LESSONS.find(lesson => lesson.id === lessonId)!.algs!.find(alg => alg.name === name)!;
const upSet = (state: string, indices: number[]) => indices.filter(index => state[index] === "U");

// Mọi sticker nằm ngoài tầng trên đều đã đúng (trừ hàng trên của bốn mặt bên).
const SIDE_TOP_ROWS = new Set([9, 10, 11, 18, 19, 20, 36, 37, 38, 45, 46, 47]);
const lowerLayersIntact = (state: string) =>
  [...state].every((letter, index) => index < 9 || SIDE_TOP_ROWS.has(index) || letter === SOLVED_FAST_STATE[index]);

describe("lộ trình học", () => {
  it("mỗi chặng có bài và mọi bài có đủ chữ vi/en", () => {
    expect(STAGES.map(stage => lessonsOfStage(stage.id).length).every(count => count > 0)).toBe(true);
    for (const lesson of LESSONS) {
      for (const key of ["title", "summary", ...Array.from({ length: lesson.steps }, (_, i) => `step${i + 1}`)]) {
        const full = `learn.${lesson.id}.${key}`;
        expect(translate("vi", full), full).not.toBe(full);
        expect(translate("en", full), full).not.toBe(full);
      }
      for (const alg of lesson.algs ?? []) if (alg.noteKey) expect(translate("vi", alg.noteKey)).not.toBe(alg.noteKey);
      if (lesson.action) expect(translate("vi", lesson.action.labelKey)).not.toBe(lesson.action.labelKey);
    }
    for (const stage of STAGES) {
      expect(translate("vi", `learn.stage.${stage.id}.title`)).not.toBe(`learn.stage.${stage.id}.title`);
      expect(translate("vi", `learn.milestone.${stage.milestone}`)).not.toBe(`learn.milestone.${stage.milestone}`);
    }
    for (const term of GLOSSARY) {
      expect(translate("vi", `learn.term.${term}.name`)).not.toBe(`learn.term.${term}.name`);
      expect(translate("en", `learn.term.${term}.desc`)).not.toBe(`learn.term.${term}.desc`);
    }
  });

  it("id bài không trùng nhau", () => {
    expect(new Set(LESSONS.map(lesson => lesson.id)).size).toBe(LESSONS.length);
  });

  it("công thức tầng 3 chỉ chạm tầng trên (các tầng dưới còn nguyên)", () => {
    for (const lesson of LESSONS.filter(item => item.id === "s2-oll" || item.id === "s2-pll" || item.id === "s4-pll" || item.id === "s6-coll" || item.id.startsWith("s1-top"))) {
      for (const alg of lesson.algs ?? []) {
        expect(lowerLayersIntact(before(alg.alg)), `${lesson.id} ${alg.name}`).toBe(true);
      }
    }
  });

  it("mô tả nhận dạng khớp với tình huống thật của công thức", () => {
    // Cạnh: 1 = sau, 3 = trái, 5 = phải, 7 = trước. Góc: 0 sau-trái, 2 sau-phải, 6 trước-trái, 8 trước-phải.
    expect(upSet(before(algOf("s1-topcross", "Line").alg), [1, 3, 5, 7])).toEqual([3, 5]);
    expect(upSet(before(algOf("s1-topcross", "L").alg), [1, 3, 5, 7])).toEqual([1, 3]);
    expect(upSet(before(algOf("s1-toporient", "Sune").alg), [0, 2, 6, 8])).toEqual([6]);
    expect(upSet(before(algOf("s1-toporient", "Anti-Sune").alg), [0, 2, 6, 8])).toEqual([2]);
    expect(upSet(before(algOf("s2-oll", "H").alg), [0, 2, 6, 8])).toEqual([]);
    expect(upSet(before(algOf("s2-oll", "Pi").alg), [0, 2, 6, 8])).toEqual([]);
    expect(upSet(before(algOf("s2-oll", "U").alg), [0, 2, 6, 8])).toEqual([0, 2]);
    expect(upSet(before(algOf("s2-oll", "T").alg), [0, 2, 6, 8])).toEqual([2, 8]);
    expect(upSet(before(algOf("s2-oll", "L (corners)").alg), [0, 2, 6, 8])).toEqual([0, 8]);
  });

  it("đèn pha ở phía sau với A-perm, cạnh đúng ở phía sau với U-perm", () => {
    const a = before(algOf("s1-topcorners", "A-perm").alg);
    expect(a[45]).toBe(a[47]);
    for (const name of ["U-perm (a)", "U-perm (b)"]) {
      const state = before(algOf("s1-topedges", name).alg);
      expect(state[1]).toBe("U");
      expect(state[46]).toBe("B");
    }
    // Ua: cạnh trước thuộc bên phải; Ub: thuộc bên trái.
    expect(before(algOf("s1-topedges", "U-perm (a)").alg)[19]).toBe("R");
    expect(before(algOf("s1-topedges", "U-perm (b)").alg)[19]).toBe("L");
  });

  it("chèn cạnh tầng giữa: mảnh trên cùng khớp tâm phải hoặc trái", () => {
    const right = before(algOf("s1-middle", "Right").alg);
    expect([right[19], right[7]]).toEqual(["F", "R"]);
    const left = before(algOf("s1-middle", "Left").alg);
    expect([left[19], left[7]]).toEqual(["F", "L"]);
  });

  it("công thức sau sub 30 đúng như mô tả", () => {
    // Chèn slot sau: chỉ slot sau tương ứng bị đụng tới, hai slot trước và cross còn nguyên.
    const slot = { backRight: [35, 17, 51, 14, 48], backLeft: [33, 53, 42, 50, 39] };
    for (const [name, mine, other] of [["Back right", slot.backRight, slot.backLeft], ["Back left", slot.backLeft, slot.backRight]] as const) {
      const state = before(algOf("s5-backslots", name).alg);
      expect(mine.some(index => state[index] !== SOLVED_FAST_STATE[index])).toBe(true);
      expect(other.every(index => state[index] === SOLVED_FAST_STATE[index])).toBe(true);
    }
    // COLL: cạnh tầng cuối đã vàng sẵn và hình vàng của hai trường hợp H giống nhau.
    const [h1, h2] = ["COLL H (1)", "COLL H (2)"].map(name => before(algOf("s6-coll", name).alg));
    for (const state of [h1!, h2!]) expect(upSet(state, [1, 3, 5, 7])).toEqual([1, 3, 5, 7]);
    expect(upSet(h1!, [0, 2, 6, 8])).toEqual(upSet(h2!, [0, 2, 6, 8]));
    expect(h1).not.toBe(h2);
    // Winter Variation: chèn kiểu thường thì F2L xong, cạnh vàng đủ nhưng còn góc chưa vàng.
    for (const name of ["WV 1", "WV 2"]) {
      const inserted = applyFastMoves(before(algOf("s6-wv", name).alg), "R U' R'");
      expect(upSet(inserted, [1, 3, 5, 7])).toEqual([1, 3, 5, 7]);
      expect(upSet(inserted, [0, 2, 6, 8]).length).toBeLessThan(4);
      expect([29, 26, 15, 23, 12].every(index => inserted[index] === SOLVED_FAST_STATE[index])).toBe(true);
    }
  });

  it("H-perm đổi trước-sau, Z-perm đổi hai cặp kề nhau", () => {
    const h = before(algOf("s2-pll", "H-perm").alg);
    expect([h[19], h[46]]).toEqual(["B", "F"]);
    const z = before(algOf("s2-pll", "Z-perm").alg);
    expect(["L", "R"]).toContain(z[19]);
    expect(lowerLayersIntact(z)).toBe(true);
  });
});
