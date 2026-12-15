import { describe, expect, it } from "vitest";
import { generateCycleAlgorithm } from "./bldCycleSearch";

/** Kết quả của bản dò cũ (trước khi tăng tốc); bản mới phải cho đúng các công thức này. */
describe("generateCycleAlgorithm", () => {
  it("keeps the corner algorithms the earlier search found", () => {
    expect(generateCycleAlgorithm("corner", "CGH")).toBe("D R' D' L' D R D' L");
    expect(generateCycleAlgorithm("corner", "DIL")).toBeNull();
  });

  it("keeps the edge algorithms the earlier search found", () => {
    expect(generateCycleAlgorithm("edge", "CGH")).toBe("D M D' L' D M' D' L");
    expect(generateCycleAlgorithm("edge", "AFK")).toBe("U2 D' L D M D' L' D M' U2");
    expect(generateCycleAlgorithm("edge", "DMS")).toBe("U' D M' D' B2 D M D' B2 U");
  });
});
