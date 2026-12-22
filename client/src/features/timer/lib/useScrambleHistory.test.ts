// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useScrambleHistory } from "./useScrambleHistory";

describe("useScrambleHistory", () => {
  it("steps back through earlier scrambles and forgets them when the event changes", () => {
    const view = renderHook(({ eventId, scramble }) => useScrambleHistory(eventId, scramble, null), {
      initialProps: { eventId: "333", scramble: "R" },
    });
    expect(view.result.current.previous).toBeUndefined();
    view.rerender({ eventId: "333", scramble: "" });
    view.rerender({ eventId: "333", scramble: "U" });
    view.rerender({ eventId: "333", scramble: "F" });
    expect(view.result.current.previous?.scramble).toBe("U");
    let restored: string | undefined;
    act(() => { restored = view.result.current.back()?.scramble; });
    view.rerender({ eventId: "333", scramble: restored! });
    expect(view.result.current.previous?.scramble).toBe("R");
    view.rerender({ eventId: "222", scramble: "R2" });
    expect(view.result.current.previous).toBeUndefined();
  });
});
