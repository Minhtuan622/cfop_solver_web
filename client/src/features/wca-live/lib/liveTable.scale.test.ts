import { describe, expect, it } from "vitest";
import { projectorScale } from "./liveTable";

const rows = (text: string) => [{ attempts: [{ text }] }];

describe("projectorScale", () => {
  it("keeps full size on a venue screen", () => {
    expect(projectorScale(1840, 5, rows("9.12"))).toBe(1);
  });

  it("shrinks on a laptop so the attempt columns do not overlap", () => {
    expect(projectorScale(1150, 5, rows("9.12"))).toBeCloseTo(0.65, 2);
  });

  it("leaves more room for attempts over a minute", () => {
    expect(projectorScale(1150, 5, rows("1:02.34"))).toBeLessThan(projectorScale(1150, 5, rows("9.12")));
  });
});
