import { describe, expect, it } from "vitest";
import {
  isBlockVisible,
  normalizePageLayout,
  orderBlocks,
  type BlockDef,
} from "./layoutPrefs";

const defs: BlockDef[] = [
  { id: "a", presets: ["focus", "balanced", "analysis"] },
  { id: "b", presets: ["balanced", "analysis"] },
  { id: "c", presets: ["analysis"] },
];

describe("layoutPrefs", () => {
  it("falls back to defaults for corrupt data", () => {
    expect(normalizePageLayout("x", defs)).toEqual({
      preset: "balanced",
      overrides: {},
      order: ["a", "b", "c"],
    });
    expect(
      normalizePageLayout({ preset: "nope", overrides: 3, order: null }, defs)
        .preset
    ).toBe("balanced");
  });

  it("appends new blocks and drops unknown ones from the saved order", () => {
    expect(orderBlocks(["c", "zzz", "a"], defs)).toEqual(["c", "a", "b"]);
  });

  it("resolves visibility from preset unless overridden", () => {
    const layout = normalizePageLayout(
      { preset: "focus", overrides: { c: true, a: false, gone: true } },
      defs
    );
    expect(layout.overrides).toEqual({ c: true, a: false });
    expect(defs.map(def => isBlockVisible(layout, def))).toEqual([
      false,
      false,
      true,
    ]);
  });
});
