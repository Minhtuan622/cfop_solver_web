import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { translate } from "@/lib/i18n";
import "@/lib/i18n/learnPack";
import { LearnPath } from "./LearnPath";

beforeEach(() => localStorage.clear());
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
