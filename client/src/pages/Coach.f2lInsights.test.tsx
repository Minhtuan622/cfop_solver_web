import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { f2lEntries } from "@/features/coach/lib/coachF2LInsights.fixtures";
import { CFOP_CLOUD_APPLIED_EVENT } from "@/lib/cloudSyncSignal";
import Coach from "./Coach";

beforeEach(()=>{localStorage.clear();localStorage.setItem("cfop-language","vi");});
afterEach(cleanup);
describe("Coach F2L observed cadence and case",()=>{
  it("shows exact measured last-pair case and exact review route; drops stale data immediately",async()=>{
    const data=JSON.stringify(f2lEntries(Date.now()));
    localStorage.setItem("cfop-solve-history-v1",data);
    render(<LanguageProvider><Coach/></LanguageProvider>);
    const card=within(screen.getByRole("region",{name:"Nhịp ghép cặp và case F2L cuối"}));
    const review=await card.findByRole("link",{name:"Ôn case F2L-04-BL"});
    expect(review.getAttribute("href")).toBe("/learn/review?lane=cfop&case=F2L-04-BL");
    expect(card.getByText(/9\/9 trace có bốn mốc slot riêng rõ ràng · 9 case cuối/)).toBeTruthy();
    expect(card.getByText("Cặp thứ 4")).toBeTruthy();
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(data);
    act(()=>{
      localStorage.setItem("cfop-solve-history-v1","[]");
      window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT));
    });
    expect(card.queryByRole("link",{name:"Ôn case F2L-04-BL"})).toBeNull();
  });
});
