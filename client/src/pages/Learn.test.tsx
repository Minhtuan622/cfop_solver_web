// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";

vi.mock("@/features/learn/components/LearnPath", () => ({ LearnPath: () => <div>path-page</div> }));
vi.mock("./Home", () => ({ default: () => <div>solver-page</div> }));
vi.mock("@/features/learn/components/KeyholeExercisePage", () => ({ KeyholeExercisePage: () => <div>keyhole-page</div> }));
vi.mock("@/features/last-layer/components/LastLayerStudyLab", () => ({
  LastLayerStudyLab: () => <div>review-page</div>,
}));

import { LanguageProvider } from "@/contexts/LanguageContext";
import Learn from "./Learn";

function renderAt(path: string) {
  const { hook } = memoryLocation({ path });
  return render(
    <LanguageProvider>
      <Router hook={hook}>
        <Learn />
      </Router>
    </LanguageProvider>
  );
}

describe("trang Giải Rubik", () => {
  afterEach(cleanup);

  it("/learn mở lộ trình", async () => {
    renderAt("/learn");
    expect(await screen.findByText("path-page")).toBeTruthy();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it.each(["/learn/solve"])("%s mở bộ giải", async path => {
    renderAt(path);
    expect(await screen.findByText("solver-page")).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("/learn/keyhole opens the dedicated exercise, not the solver or path", async () => {
    renderAt("/learn/keyhole");
    expect(await screen.findByText("keyhole-page")).toBeTruthy();
    expect(screen.queryByText("path-page")).toBeNull();
    expect(screen.queryByText("solver-page")).toBeNull();
  });

  it("/learn/review mở phần ôn tập", async () => {
    renderAt("/learn/review");
    expect(await screen.findByText("review-page")).toBeTruthy();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
});
