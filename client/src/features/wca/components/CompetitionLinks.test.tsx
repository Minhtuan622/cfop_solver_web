import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import type { CompetitionInfo } from "../lib/myCompetitions";
import { Links } from "./MyCompetitionDetail";

afterEach(cleanup);

const info = (startDate: string, endDate = startDate) =>
  ({ id: "Test2027", startDate, endDate, wcaUrl: "https://wca/x", liveUrl: "https://live/x", website: null, externalRegistrationPage: null }) as unknown as CompetitionInfo;

describe("Links", () => {
  it("links to our own live results once the competition has started", () => {
    render(<LanguageProvider><Links info={info("2000-01-01")} /></LanguageProvider>);
    expect(screen.getByRole("link", { name: /CFOP Solver/ })).toHaveAttribute("href", "/wca/live/Test2027");
    expect(screen.getByRole("link", { name: /WCA Live/ })).toHaveAttribute("href", "https://live/x");
  });

  it("leaves it to the page header while the competition is running", () => {
    render(<LanguageProvider><Links info={info("2000-01-01", "2999-01-01")} /></LanguageProvider>);
    expect(screen.queryByRole("link", { name: /CFOP Solver/ })).toBeNull();
  });

  it("hides it before the start date", () => {
    render(<LanguageProvider><Links info={info("2099-01-01")} /></LanguageProvider>);
    expect(screen.queryByRole("link", { name: /CFOP Solver/ })).toBeNull();
  });
});
