// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";

vi.mock("./Home", () => ({ default: () => <div>solver-page</div> }));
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

  it.each(["/learn", "/learn/solve"])("%s mở bộ giải", async path => {
    renderAt(path);
    expect(await screen.findByText("solver-page")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Giải khối của tôi" }).getAttribute("aria-current")).toBe("page");
  });

  it("/learn/review mở phần ôn tập", async () => {
    renderAt("/learn/review");
    expect(await screen.findByText("review-page")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ôn tập" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Giải khối của tôi" }).getAttribute("aria-current")).toBeNull();
  });
});
