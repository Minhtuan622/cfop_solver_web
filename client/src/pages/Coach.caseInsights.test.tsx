import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CFOP_CLOUD_APPLIED_EVENT } from "@/lib/cloudSyncSignal";
import { measuredEntries } from "@/features/coach/lib/coachCaseInsights.fixtures";
import Coach from "./Coach";

const KEY = "cfop-solve-history-v1";
const mount = () => render(<LanguageProvider><Coach /></LanguageProvider>);
const section = () => within(screen.getByRole("region", { name: "Case OLL/PLL nên xem lại" }));

beforeEach(() => { localStorage.clear(); localStorage.setItem("cfop-language", "vi"); });
afterEach(cleanup);

describe("Coach measured case recommendations", () => {
  it("shows the actual case evidence and exact review destination without altering history", async () => {
    const entries = measuredEntries(Date.now());
    const raw = JSON.stringify(entries);
    localStorage.setItem(KEY, raw);
    mount();
    const link = await section().findByRole("link", { name: "Ôn case OLL-26" });
    expect(link.getAttribute("href")).toBe("/learn/review?lane=cfop&case=OLL-26");
    expect(section().getByText(/9\/9 trace qua kiểm tra/)).toBeTruthy();
    expect(within(link.closest("li")!).getByText(/3 lần gặp/)).toBeTruthy();
    expect(localStorage.getItem(KEY)).toBe(raw);
    act(() => {
      localStorage.setItem(KEY, "[]");
      window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT));
    });
    expect(section().queryByRole("link", { name: "Ôn case OLL-26" })).toBeNull();
    expect(section().getByRole("button", { name: "Mở Timer để ghi trace" })).toBeTruthy();
  });

  it("does not assign a case from manual-only data and explains the prerequisite in English", () => {
    localStorage.setItem("cfop-language", "en");
    localStorage.setItem(KEY, JSON.stringify(measuredEntries(Date.now()).map(item => ({...item, source: "manual"}))));
    mount();
    const card = within(screen.getByRole("region", { name: "OLL/PLL cases to revisit" }));
    expect(card.getByText(/Manual splits and total times still help Coach/)).toBeTruthy();
    expect(card.queryByRole("link", { name: /Review case/ })).toBeNull();
  });
});
