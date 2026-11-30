// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CompetitionTabs } from "./CompetitionTabs";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("CompetitionTabs", () => {
  it("dẫn tới /rooms và /competition, đánh dấu tab hiện tại", () => {
    localStorage.setItem("cfop-language", "vi");
    render(<LanguageProvider><CompetitionTabs active="rankings" /></LanguageProvider>);
    const rooms = screen.getByRole("link", { name: "Thi đấu" });
    const rankings = screen.getByRole("link", { name: "Xếp hạng" });
    expect(rooms).toHaveAttribute("href", "/rooms");
    expect(rankings).toHaveAttribute("href", "/competition");
    expect(rankings).toHaveAttribute("aria-current", "page");
    expect(rooms).not.toHaveAttribute("aria-current");
  });
});
