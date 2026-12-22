// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addSolveHistory, readSolveHistory } from "@/lib/solveHistory";
import { useTimerSolveEditor } from "./useTimerSolveEditor";

describe("useTimerSolveEditor", () => {
  beforeEach(() => localStorage.clear());

  it("keeps the exact time when only the note changes", async () => {
    const entry = addSolveHistory({ elapsedMs: 12_346, inspectionMs: 0, penalty: "none", phaseSplits: [], input: "R U", inputKind: "scramble", moves: 0, tags: [], eventId: "333" });
    const view = renderHook(() => useTimerSolveEditor({ onSaved: vi.fn(), unfinishedMessage: "", unsupportedMessage: "" }));
    act(() => view.result.current.open(entry));
    expect(view.result.current.editSeconds).toBe("12.34");
    act(() => view.result.current.setEditNote("lockup"));
    await act(() => view.result.current.save());
    expect(readSolveHistory()[0]).toMatchObject({ elapsedMs: 12_346, note: "lockup" });
  });
});
