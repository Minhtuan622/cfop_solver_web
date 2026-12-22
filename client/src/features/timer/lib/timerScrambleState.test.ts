import { describe, expect, it } from "vitest";
import { safeScrambleState } from "./timerScrambleState";

describe("safeScrambleState", () => {
  it("khối scramble cầm U trắng, F xanh", () => {
    const state = safeScrambleState("R U F2");
    // Chữ cái màu của CubeNet: D là trắng, F là xanh lá.
    expect(state[4]).toBe("D");
    expect(state[2 * 9 + 4]).toBe("F");
  });
});
