import { describe, expect, it } from "vitest";
import { algorithmKey, checkCfopAlgorithm, MAX_ALGORITHM_LENGTH, normalizeAlgorithmText } from "./cfopAlgorithmCheck";
import { CFOP_CASES } from "./cfopCatalogData";

const SUNE = "R U R' U R U2 R'";
const ANTI_SUNE = "R U2 R' U' R U' R'";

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
    }
  });
});

describe("algorithmKey", () => {
  it("coi Rw và r là một nước", () => {
    expect(algorithmKey("Rw U Rw'")).toBe(algorithmKey("r U r'"));
  });
});
