import { describe, expect, it } from "vitest";
import { solveRowNames } from "./rowNames";

const entry = (id: string, name: string, day: string) => ({ id, name, day });

describe("solveRowNames", () => {
  it("adds the day, then an order number, only when names collide", () => {
    const names = solveRowNames(
      [entry("a", "15.32, 16:42", "01/12"), entry("b", "15.32, 16:42", "02/12"), entry("c", "15.32, 16:42", "02/12"), entry("d", "9.10, 08:00", "02/12")],
      item => item.name,
      item => item.day,
    );
    expect(Array.from(names.values())).toEqual(["15.32, 16:42, 01/12", "15.32, 16:42, 02/12 (1)", "15.32, 16:42, 02/12 (2)", "9.10, 08:00"]);
  });
});
