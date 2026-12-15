// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";

const mounts = vi.hoisted(() => ({ count: 0 }));

vi.mock("./StudyHome", async () => {
  const { useEffect } = await import("react");
  return {
    StudyHome: () => {
      useEffect(() => {
        mounts.count += 1;
      }, []);
      return <div data-testid="study-home" />;
    },
  };
});
vi.mock("./StudySidebar", () => ({ StudySidebar: () => <nav data-testid="study-sidebar" /> }));
vi.mock("@/lib/solverRuntime", async importOriginal => ({
  ...(await importOriginal<typeof import("@/lib/solverRuntime")>()),
  listLastLayerCasesInBrowser: async () => [],
}));

import { LastLayerStudyLab } from "./LastLayerStudyLab";

function fakeMedia(initial: boolean) {
  let matches = initial;
  const listeners = new Set<() => void>();
  window.matchMedia = ((query: string) => ({
    get matches() {
      return matches;
    },
    media: query,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  })) as unknown as typeof window.matchMedia;
  return (next: boolean) => {
    matches = next;
    listeners.forEach(fn => fn());
  };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  mounts.count = 0;
});

describe("LastLayerStudyLab xoay màn hình", () => {
  it("keeps the running session when the layout crosses the wide breakpoint", async () => {
    const setWide = fakeMedia(false);
    render(
      <LanguageProvider>
        <LastLayerStudyLab language="vi" />
      </LanguageProvider>
    );
    await screen.findByTestId("study-home");
    expect(screen.queryByTestId("study-sidebar")).toBeNull();
    expect(mounts.count).toBe(1);

    act(() => setWide(true));
    expect(screen.getByTestId("study-sidebar")).toBeInTheDocument();
    act(() => setWide(false));
    act(() => setWide(true));

    expect(screen.getByTestId("study-home")).toBeInTheDocument();
    expect(mounts.count).toBe(1);
  });
});
