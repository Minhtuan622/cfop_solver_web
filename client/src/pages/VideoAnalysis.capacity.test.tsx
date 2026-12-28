import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import VideoAnalysis from "./VideoAnalysis";
import { LanguageProvider } from "@/contexts/LanguageContext";
import {
  MAX_SESSION_MOVES,
  type ManualSession,
} from "@/features/video-analysis/lib/manualSession";
import {
  readVideoDraft,
  writeVideoDraft,
} from "@/features/video-analysis/lib/sessionDraft";

const full: ManualSession = {
  scramble: "R U",
  inspection: "",
  startMs: 100,
  endMs: 2000,
  moves: [
    { move: "U'", startMs: 100, endMs: 101, confidence: 0.4 },
    { move: "R'", startMs: 103, endMs: 104, confidence: 0.9 },
    ...Array.from({ length: MAX_SESSION_MOVES - 2 }, (_, i) => ({
      move: i % 2 ? "F'" : "F",
      startMs: 110 + 2 * i,
      endMs: 111 + 2 * i,
      confidence: i % 2 ? 0.9 : 0.7,
    })),
  ],
};
const mount = (session: ManualSession) => {
  writeVideoDraft({ session });
  render(
    <LanguageProvider>
      <VideoAnalysis />
    </LanguageProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: /^Options$/ }));
  fireEvent.click(screen.getByRole("button", { name: "Edit moves" }));
  const editor = within(screen.getByTestId("video-editor"));
  const text = editor.getByLabelText(
    "Enter moves (Enter adds them at the current time)"
  ) as HTMLInputElement;
  return { editor, text };
};
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("cfop-language", "en");
  window.history.replaceState(null, "", "/video");
});
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

it("does not replace a later recorded token when Enter is pressed at the 400 move limit", () => {
  const { editor, text } = mount(full);
  fireEvent.change(text, { target: { value: "R" } });
  fireEvent.keyDown(text, { key: "Enter" });
  expect(readVideoDraft()?.session).toEqual(full);
  expect(text.value).toBe("R");
  expect(editor.getByText(/Too many moves/)).toBeTruthy();
  expect(
    (editor.getByRole("button", { name: "Add" }) as HTMLButtonElement).disabled
  ).toBe(true);
  const pad = editor.getByRole("group", { name: /move pad/i });
  expect(
    (within(pad).getByRole("button", { name: "R" }) as HTMLButtonElement)
      .disabled
  ).toBe(true);
});

it("keeps an over-capacity pasted batch intact until edited to an exact fit", () => {
  const session = { ...full, moves: full.moves.slice(0, -1) };
  const { editor, text } = mount(session);
  fireEvent.change(text, { target: { value: "U U'" } });
  fireEvent.keyDown(text, { key: "Enter" });
  expect(readVideoDraft()?.session).toEqual(session);
  expect(text.value).toBe("U U'");
  expect(editor.getByText(/Too many moves/)).toBeTruthy();
  fireEvent.change(text, { target: { value: "U" } });
  fireEvent.click(editor.getByRole("button", { name: "Add" }));
  expect(readVideoDraft()?.session.moves).toEqual([
    { move: "U", startMs: 0, endMs: 0, confidence: 1 },
    ...session.moves,
  ]);
  expect(text.value).toBe("");
});
