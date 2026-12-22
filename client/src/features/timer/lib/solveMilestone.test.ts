import { describe, expect, it } from "vitest";
import { solveMilestone } from "./solveMilestone";

describe("solveMilestone", () => {
  it("chỉ báo khi vừa chạm đúng mốc", () => {
    expect(solveMilestone(1_000)).toBe(1_000);
    expect(solveMilestone(100)).toBe(100);
    expect(solveMilestone(1_001)).toBeNull();
    expect(solveMilestone(99)).toBeNull();
  });
});
