import { pickOption, pickView } from "@/test/pickView";
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { translate } from "@/lib/i18n";
import "@/lib/i18n/learnPack";
import { LearnPath } from "./LearnPath";

/** Bật hoặc tắt bố cục máy tính (màn rộng, chuột) cho useDesk. */
function stubMatchMedia(matches: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("pointer: fine") ? matches : false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }));
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  stubMatchMedia(false);
});
afterEach(cleanup);

const setLayout = (value: unknown) => localStorage.setItem("cfop-layout-v1", JSON.stringify({ learn: value }));
const progress = () => screen.queryByRole("progressbar", { name: translate("vi", "learn.path.overview") });
const next = () => screen.queryByRole("region", { name: translate("vi", "learn.path.next") });

describe("Learn bố cục tùy chỉnh", () => {
  it("shows progress and the next lesson by default", () => {
    render(<LearnPath />);
    expect(progress()).toBeTruthy();
    expect(next()).toBeTruthy();
  });

  it("hides the progress bar when switched off", () => {
    setLayout({ preset: "balanced", overrides: { progress: false } });
    render(<LearnPath />);
    expect(progress()).toBeNull();
    expect(next()).toBeTruthy();
  });

  it("hides the next-lesson card when switched off", () => {
    setLayout({ preset: "balanced", overrides: { next: false } });
    render(<LearnPath />);
    expect(next()).toBeNull();
    expect(progress()).toBeTruthy();
  });
});

describe("Learn trên máy tính", () => {
  it("shows one stage at a time and switches stage from the options sheet", () => {
    stubMatchMedia(true);
    render(<LearnPath />);
    const stage0 = translate("vi", "learn.stage.0.title");
    const stage1 = translate("vi", "learn.stage.1.title");
    expect(screen.getByRole("heading", { name: stage0 })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: stage1 })).toBeNull();
    pickView(translate("vi", "learn.path.stageLabel", { n: 1 }));
    expect(screen.getByRole("heading", { name: stage1 })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: stage0 })).toBeNull();
  });

  it("lists every stage below a phone or tablet layout", () => {
    render(<LearnPath />);
    expect(screen.getByRole("heading", { name: translate("vi", "learn.stage.0.title") })).toBeTruthy();
    expect(screen.getByRole("heading", { name: translate("vi", "learn.stage.1.title") })).toBeTruthy();
  });
});

describe("Learn nhớ bài đang đọc", () => {
  it("opens the same lesson again after leaving the page", () => {
    const first = render(<LearnPath />);
    const title = translate("vi", "learn.s0-rotations.title");
    fireEvent.click(screen.getByRole("button", { name: new RegExp(title) }));
    first.unmount();
    render(<LearnPath />);
    expect(screen.getByRole("button", { name: new RegExp(title) })).toHaveAttribute("aria-expanded", "true");
  });
});

describe("Learn chọn loại khối", () => {
  it("switches track from the picker on the page", () => {
    render(<LearnPath />);
    pickOption(translate("vi", "learn.track.label"), translate("vi", "learn.track.pyram"));
    expect(screen.getByRole("heading", { level: 2 }).textContent).toContain("Pyraminx");
  });
});
