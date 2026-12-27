import { describe, expect, it } from "vitest";
import { algorithmKey, checkCfopAlgorithm, MAX_ALGORITHM_LENGTH, normalizeAlgorithmText } from "./cfopAlgorithmCheck";
import { CFOP_CASES } from "./cfopCatalogData";
import { applyFastMoves, invertAlgorithm, isSolvedAnyOrientation, SOLVED_FAST_STATE } from "@/lib/fastCube";

const SUNE = "R U R' U R U2 R'";
const ANTI_SUNE = "R U2 R' U' R U' R'";
const T_PERM = "R U R' U' R' F R2 U' R' U' R U R' F'";

describe("normalizeAlgorithmText", () => {
  it("bỏ ngoặc, dấu phẩy và đổi R2' thành R2", () => {
    expect(normalizeAlgorithmText("(R U R'), U R2' U2'")).toEqual({ ok: true, algorithm: "R U R' U R2 U2" });
  });
  it("từ chối chuỗi rỗng, quá dài và ký hiệu lạ", () => {
    expect(normalizeAlgorithmText("  ")).toEqual({ ok: false, reason: "empty" });
    expect(normalizeAlgorithmText("U ".repeat(MAX_ALGORITHM_LENGTH))).toEqual({ ok: false, reason: "tooLong" });
    expect(normalizeAlgorithmText("R U Q")).toEqual({ ok: false, reason: "unsupported", token: "Q" });
    expect(normalizeAlgorithmText("R3")).toEqual({ ok: false, reason: "unsupported", token: "R3" });
  });
});

describe("checkCfopAlgorithm", () => {
  it("nhận chính công thức mặc định và công thức viết theo cách khác", () => {
    expect(checkCfopAlgorithm(SUNE, SUNE).ok).toBe(true);
    expect(checkCfopAlgorithm("r U R' U' r' F R F'", "Rw U R' U' Rw' F R F'").ok).toBe(true);
  });

  it("nhận công thức đúng có lệch AUF ở đầu và cuối", () => {
    expect(checkCfopAlgorithm(SUNE, `U ${SUNE}`).ok).toBe(true);
    expect(checkCfopAlgorithm(SUNE, `${SUNE} U2`).ok).toBe(true);
    expect(checkCfopAlgorithm(SUNE, `U' ${SUNE} U`).ok).toBe(true);
  });

  it("từ chối công thức sai case", () => {
    expect(checkCfopAlgorithm(SUNE, ANTI_SUNE)).toEqual({ ok: false, reason: "wrong" });
    expect(checkCfopAlgorithm(SUNE, "R U R'")).toEqual({ ok: false, reason: "wrong" });
  });

  it("mọi case trong catalog đều qua chính công thức của nó", () => {
    for (const row of CFOP_CASES) {
      expect(checkCfopAlgorithm(row.algorithm, row.algorithm).ok, row.id).toBe(true);
      expect(checkCfopAlgorithm(row.algorithm, row.algorithm, row.family).ok, row.id).toBe(true);
    }
  });

  it("OLL nhận công thức thay thế để lại hoán vị tầng trên khác", () => {
    const oll21 = "R U2 R' U' R U R' U' R U' R'";
    const alternative = "R U R' U R U' R' U R U2 R'";
    expect(checkCfopAlgorithm(oll21, alternative, "oll").ok).toBe(true);
    expect(checkCfopAlgorithm(oll21, `${oll21} ${T_PERM}`, "oll").ok).toBe(true);
    expect(checkCfopAlgorithm(oll21, `${oll21} ${T_PERM}`, "oh-oll").ok).toBe(true);
    // Không truyền nhóm case thì vẫn đòi giải hết như PLL.
    expect(checkCfopAlgorithm(oll21, alternative).ok).toBe(false);
  });

  it("OLL vẫn từ chối công thức định hướng sai hoặc phá F2L", () => {
    expect(checkCfopAlgorithm(SUNE, ANTI_SUNE, "oll")).toEqual({ ok: false, reason: "wrong" });
    expect(checkCfopAlgorithm(SUNE, `${SUNE} R U R'`, "oll")).toEqual({ ok: false, reason: "wrong" });
  });

  it("F2L chỉ cần hai tầng dưới nguyên vẹn", () => {
    expect(checkCfopAlgorithm("U R U' R'", `U R U' R' ${SUNE}`, "f2l").ok).toBe(true);
    expect(checkCfopAlgorithm("U R U' R'", "R U R'", "f2l")).toEqual({ ok: false, reason: "wrong" });
  });

  it("COLL và OLLCP cần góc đúng chỗ, cạnh tầng trên tuỳ ý", () => {
    const coll = "R' U' R U' R' U2 R";
    expect(checkCfopAlgorithm(coll, `${coll} M2 U M U2 M' U M2`, "coll").ok).toBe(true);
    expect(checkCfopAlgorithm(coll, `${coll} M2 U M U2 M' U M2`, "ollcp").ok).toBe(true);
    expect(checkCfopAlgorithm(coll, `${coll} ${T_PERM}`, "coll")).toEqual({ ok: false, reason: "wrong" });
  });

  it("allows a physical last-layer AUF after the submitted PLL changes grip", () => {
    const algorithm = CFOP_CASES.find(row => row.id === "PLL-F")!.algorithm;
    const state = applyFastMoves(SOLVED_FAST_STATE, invertAlgorithm(algorithm));
    for (const rotation of ["", "x", "x2", "x'", "z", "z'"]) {
      for (const offset of ["U", "U2", "U'"]) {
        const candidate = [algorithm, offset, rotation].filter(Boolean).join(" ");
        const end = applyFastMoves(state, candidate);
        // This is an independently replayed AUF about the original top
        // color, in the physical hold left by the submitted algorithm.
        const physicalCorrection = [invertAlgorithm(rotation), invertAlgorithm(offset), rotation].filter(Boolean).join(" ");
        expect(isSolvedAnyOrientation(applyFastMoves(end, physicalCorrection)), candidate).toBe(true);
        expect(checkCfopAlgorithm(algorithm, candidate, "pll").ok, candidate).toBe(true);
      }
    }
    // A side-layer disturbance is not an AUF even if the cube is rotated.
    expect(checkCfopAlgorithm(algorithm, algorithm + " R x", "pll")).toEqual({ ok: false, reason: "wrong" });
  });

  it("allows rotated COLL corner alignment without accepting a wrong permutation", () => {
    const coll = "R' U' R U' R' U2 R";
    expect(checkCfopAlgorithm(coll, coll + " U x", "coll").ok).toBe(true);
    expect(checkCfopAlgorithm(coll, coll + " " + T_PERM + " x", "coll")).toEqual({ ok: false, reason: "wrong" });
  });

  it("PLL vẫn phải giải xong cả khối", () => {
    const ua = "R U' R U R U R U' R' U' R2";
    expect(checkCfopAlgorithm(ua, "M2 U M U2 M' U M2", "pll").ok).toBe(true);
    expect(checkCfopAlgorithm(ua, "R' U R' U' R' U' R' U R U R2", "pll")).toEqual({ ok: false, reason: "wrong" });
    expect(checkCfopAlgorithm(ua, `${ua} ${T_PERM}`, "pll")).toEqual({ ok: false, reason: "wrong" });
  });
});

describe("algorithmKey", () => {
  it("coi Rw và r là một nước", () => {
    expect(algorithmKey("Rw U Rw'")).toBe(algorithmKey("r U r'"));
  });
});
