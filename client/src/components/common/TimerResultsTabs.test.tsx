// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { TimerResultsTabs } from "./TimerResultsTabs";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("TimerResultsTabs", () => {
  it("đánh dấu tab hiện tại bằng aria-current và dẫn tới /timer, /history", () => {
    localStorage.setItem("cfop-language", "vi");
    render(<LanguageProvider><TimerResultsTabs active="results" /></LanguageProvider>);
    const timer = screen.getByRole("link", { name: "Bấm giờ" });
    const results = screen.getByRole("link", { name: "Kết quả" });
    expect(timer).toHaveAttribute("href", "/timer");
    expect(results).toHaveAttribute("href", "/history");
    expect(results).toHaveAttribute("aria-current", "page");
    expect(timer).not.toHaveAttribute("aria-current");
  });
});
