import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { PlayerControls } from "./PlayerControls";
import { MovePad } from "./MovePad";

afterEach(cleanup);

it("retains every player control and provides a 44px target in each direction", () => {
  localStorage.setItem("cfop-language", "en");
  const onStep = vi.fn();
  const onSpeed = vi.fn();
  const onFpsChange = vi.fn();
  render(<LanguageProvider><PlayerControls playing={false} onToggle={vi.fn()} onStep={onStep} speed={1} onSpeed={onSpeed} fps={30} onFpsChange={onFpsChange} /></LanguageProvider>);
  const controls = within(screen.getByTestId("video-playback-controls"));
  expect(controls.getAllByRole("button")).toHaveLength(9);
  for (const button of controls.getAllByRole("button")) {
    expect(button.classList.contains("min-h-11")).toBe(true);
    expect(button.classList.contains("min-w-11")).toBe(true);
  }
  fireEvent.click(controls.getByRole("button", { name: "Back one frame" }));
  fireEvent.click(controls.getByRole("button", { name: "0.25×" }));
  fireEvent.click(controls.getByRole("button", { name: "60 fps" }));
  expect(onStep).toHaveBeenCalledWith(-1);
  expect(onSpeed).toHaveBeenCalledWith(0.25);
  expect(onFpsChange).toHaveBeenCalledWith(60);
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
