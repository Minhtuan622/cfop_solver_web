import { describe, expect, it } from "vitest";
import kit from "../../../../../scripts/video-analysis/kits/kit-v1.json";
import { findLabelProblems } from "./reconstruction";
import { createRecordedLabel, renderRecordingKit, scrambleNetSvg, type KitItem } from "./recordingKit";

const ITEM: KitItem = {
  id: "kit-01",
  scramble: "R U",
  inspection: "",
  phases: [
    { name: "cross", moves: "U'" },
    { name: "f2l_FR", moves: "" },
    { name: "pll", moves: "R'", caseId: "Ua" },
  ],
};

describe("createRecordedLabel", () => {
  it("lists the moves without timings and skips empty phases", () => {
    expect(createRecordedLabel(ITEM)).toEqual({
      version: 1,
      id: "kit-01",
      source: "recorded",
      scramble: "R U",
      inspection: "",
      moves: [{ move: "U'" }, { move: "R'" }],
      phases: [
        { name: "cross", from: 0, to: 1 },
        { name: "pll", from: 1, to: 2 },
      ],
    });
  });

  it("refuses a script whose solution does not solve the cube", () => {
    expect(() => createRecordedLabel({ ...ITEM, phases: [{ name: "cross", moves: "U'" }] })).toThrow(/Invalid kit item/);
  });
});

describe("renderRecordingKit", () => {
  it("prints every solve with its scramble, colour net and phases", () => {
    const html = renderRecordingKit([ITEM, { ...ITEM, id: "kit-02" }], { title: "Kit <test>", version: "kit-v1" });
    expect(html).toContain('<section class="card" id="kit-01">');
    expect(html).toContain('<section class="card" id="kit-02">');
    expect(html).toContain("<td>PLL (Ua)</td><td>R&#39;</td>");
    expect(html).not.toContain("f2l_FR");
    expect(html).toContain("Kit &#60;test&#62;");
  });

  it("draws the solved net with white on top and green in front", () => {
    const svg = scrambleNetSvg("");
    expect(svg.match(/<rect /g)).toHaveLength(54);
    expect(svg.match(/fill="#ffffff"/g)).toHaveLength(9);
    expect(svg).toContain('x="43" y="1"');
  });
});

describe("frozen recording kit", () => {
  it("only contains scripts that solve the cube", () => {
    const items = kit.items as KitItem[];
    expect(items).toHaveLength(15);
    for (const item of items) expect(findLabelProblems(createRecordedLabel(item)), item.id).toEqual([]);
  });
});
