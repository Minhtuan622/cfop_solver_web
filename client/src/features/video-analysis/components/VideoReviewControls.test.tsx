import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { PlayerControls } from "./PlayerControls";
import { MovePad } from "./MovePad";
import { VideoPlayer } from "./VideoPlayer";

beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
});

afterEach(cleanup);

it("retains every player control and provides a 44px target in each direction", async () => {
  localStorage.setItem("cfop-language", "en");
  const onStep = vi.fn();
  const onSpeed = vi.fn();
  const onFpsChange = vi.fn();
  render(<LanguageProvider><PlayerControls playing={false} onToggle={vi.fn()} onStep={onStep} speed={1} onSpeed={onSpeed} fps={25} onFpsChange={onFpsChange} /></LanguageProvider>);
  const controls = within(screen.getByTestId("video-playback-controls"));
  expect(controls.getAllByRole("button")).toHaveLength(7);
  for (const button of controls.getAllByRole("button")) {
    expect(button.classList.contains("min-h-11")).toBe(true);
    expect(button.classList.contains("min-w-11")).toBe(true);
  }
  const fps = controls.getByRole("combobox", { name: "Step rate (FPS)" });
  expect(fps.textContent).toContain("25 fps");
  expect(fps.classList.contains("min-h-11")).toBe(true);
  expect(fps.classList.contains("min-w-11")).toBe(true);
  expect(controls.getByRole("button", { name: "Play or pause" }).getAttribute("aria-pressed")).toBe("false");
  const user = userEvent.setup();
  fireEvent.click(controls.getByRole("button", { name: "Step backward (approx. one frame)" }));
  fireEvent.click(controls.getByRole("button", { name: "0.25×" }));
  fps.focus();
  await user.keyboard("{ArrowDown}");
  expect(screen.getAllByRole("option")).toHaveLength(6);
  expect(screen.getByRole("option", { name: "25 fps" }).getAttribute("aria-selected")).toBe("true");
  await user.click(screen.getByRole("option", { name: "60 fps" }));
  expect(onStep).toHaveBeenCalledWith(-1);
  expect(onSpeed).toHaveBeenCalledWith(0.25);
  expect(onFpsChange).toHaveBeenCalledWith(60);
});

it.each([24, 25, 30, 50, 60, 120])("steps local media by the selected rate %i fps", fps => {
  localStorage.setItem("cfop-language", "en");
  const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  try {
    render(<LanguageProvider><VideoPlayer src="blob:fixture" fps={fps} onFpsChange={() => {}} onTime={() => {}} onError={() => {}} /></LanguageProvider>);
    const video = screen.getByLabelText("Solve video") as HTMLVideoElement;
    video.currentTime = 1;
    fireEvent.click(screen.getByRole("button", { name: "Step forward (approx. one frame)" }));
    expect(video.currentTime).toBeCloseTo(1 + 1 / fps, 6);
    fireEvent.click(screen.getByRole("button", { name: "Step backward (approx. one frame)" }));
    expect(video.currentTime).toBeCloseTo(1, 6);
  } finally { pause.mockRestore(); }
});

it("retains all 18 layer/rotation keys and modifier buttons with a narrow three-column layout", () => {
  localStorage.setItem("cfop-language", "en");
  const onMove = vi.fn();
  render(<LanguageProvider><MovePad onMove={onMove} /></LanguageProvider>);
  const pad = within(screen.getByRole("group", { name: "Move pad" }));
  const keys = pad.getAllByRole("button");
  const modifiers = pad.getAllByRole("radio");
  expect(keys).toHaveLength(18);
  expect(modifiers).toHaveLength(3);
  for (const button of [...keys, ...modifiers]) {
    expect(button.classList.contains("min-h-11")).toBe(true);
    expect(button.classList.contains("min-w-11")).toBe(true);
  }
  expect(keys[0].parentElement?.classList.contains("grid-cols-3")).toBe(true);
  expect(keys[6].parentElement?.classList.contains("grid-cols-3")).toBe(true);
  fireEvent.click(pad.getByRole("radio", { name: "Prime (')" }));
  fireEvent.click(pad.getByRole("button", { name: "r'" }));
  expect(onMove).toHaveBeenCalledWith("r'");
});
