import { describe, expect, it } from "vitest";
import { holdDays, holdDuration, holdLabel } from "./exportView";

describe("holdDuration", () => {
  it("counts whole years, months and days", () => {
    expect(holdDuration("2018-06-30", "2023-09-02")).toEqual({ years: 5, months: 2, days: 3 });
    expect(holdDuration("2023-01-31", "2023-03-01")).toEqual({ years: 0, months: 1, days: 1 });
  });
  it("rejects bad or reversed dates", () => {
    expect(holdDuration("", "2023-01-01")).toBeNull();
    expect(holdDuration("2024-01-01", "2023-01-01")).toBeNull();
  });
  it("labels in both languages", () => {
    expect(holdLabel({ years: 5, months: 2, days: 3 }, "vi")).toBe("5 năm 2 tháng");
    expect(holdLabel({ years: 0, months: 0, days: 9 }, "en")).toBe("9 d");
    expect(holdDays("2024-01-01", "2024-01-31")).toBe(30);
  });
});
