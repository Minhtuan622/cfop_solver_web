import { describe, expect, it } from "vitest";
import { stateMessage } from "./stateMessage";

const t = (key: string) => key;

describe("stateMessage", () => {
  it("keeps the incomplete-input hint instead of calling the cube unreachable", () => {
    expect(stateMessage({ valid: false, message: "home.incompleteState" }, t)).toBe("home.incompleteState");
    expect(stateMessage({ valid: false, message: "corner twist" }, t)).toBe("home.state.impossible");
  });
});
