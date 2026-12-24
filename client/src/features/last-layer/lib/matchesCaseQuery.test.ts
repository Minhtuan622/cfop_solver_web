import { describe, expect, it } from "vitest";
import { caseQueryRank, matchesCaseQuery } from "./matchesCaseQuery";

const make = (name: string, algorithm = "R U R'") => ({ id: name, name, group: "g", algorithm });
const search = (names: string[], needle: string) =>
  names
    .map(name => make(name))
    .filter(item => matchesCaseQuery(item, needle))
    .sort((a, b) => caseQueryRank(a, needle) - caseQueryRank(b, needle))
    .map(item => item.name);

describe("tìm trường hợp", () => {
  it("gõ số không cần số 0 đứng đầu và case đúng số đứng đầu", () => {
    expect(search(["F2L 30", "F2L 03 · FL", "F2L 03"], "f2l 3")).toEqual(["F2L 03", "F2L 03 · FL", "F2L 30"]);
    expect(search(["F2L 03"], "f2l 03")).toEqual(["F2L 03"]);
  });

  it("biệt danh đúng đứng trước biệt danh chỉ chứa chữ đó", () => {
    expect(search(["OLL 9 (Sune fish)", "OLL 26 (Sune)"], "sune")).toEqual(["OLL 26 (Sune)", "OLL 9 (Sune fish)"]);
  });

  it("vẫn tìm được theo công thức", () => {
    expect(matchesCaseQuery(make("PLL", "R U R' U'"), "r u r'")).toBe(true);
  });
});
