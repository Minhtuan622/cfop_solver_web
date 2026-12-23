import { describe, expect, it } from "vitest";
import { stateMessage } from "./stateMessage";

const t = (key: string) => key;

describe("stateMessage", () => {
  it("keeps the incomplete-input hint instead of calling the cube unreachable", () => {
    expect(stateMessage({ valid: false, message: "home.incompleteState" }, t)).toBe("home.incompleteState");
    expect(stateMessage({ valid: false, message: "corner twist" }, t)).toBe("home.state.impossible");
  });

  const show = (key: string, values?: Record<string, string | number>) =>
    values ? `${key} ${Object.values(values).join(" | ")}` : key;

  it("says which colour is over and which is under", () => {
    const state = "U".repeat(8) + "R".repeat(10) + "F".repeat(9) + "D".repeat(9) + "L".repeat(9) + "B".repeat(9);
    expect(stateMessage({ valid: false, message: "Color U must appear exactly 9 times" }, show, state)).toBe(
      "home.state.colorOffBy cube.color.orange (10) | cube.color.yellow (8)",
    );
  });

  it("names the colours of a piece no real cube has", () => {
    expect(stateMessage({ valid: false, message: "Invalid corner colors at 1,1,1: URR" }, show)).toBe(
      "home.state.noCorner cube.color.yellow, cube.color.orange, cube.color.orange",
    );
  });
});
