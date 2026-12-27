// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { ACCOUNT_OWNER_KEY, adoptAccountData } from "@/lib/accountData";
import { crossPracticeKey, readCrossPractice, saveCrossPractice } from "@/features/coach/lib/coachCrossPractice";
import { f2lEntries } from "@/features/coach/lib/coachF2LInsights.fixtures";
import { writeCrossCycle } from "@/features/coach/lib/coachCrossCycle";
import Coach from "./Coach";

vi.mock("@/lib/timerEvents", async importOriginal=>({
  ...(await importOriginal<typeof import("@/lib/timerEvents")>()),
  generateTimerScramble: async ()=>"R U F' D2 L B2",
}));
const NOW=1_800_000_000_000;
let now=NOW, clock=100;
const mount=()=>render(<LanguageProvider><Coach/></LanguageProvider>);
const drill=()=>within(screen.getByRole("region",{name:"Luyện Cross riêng"}));
const weekly=()=>within(screen.getByRole("region",{name:"Việc ưu tiên tuần này"}));
const click=(name:string)=>fireEvent.click(drill().getByRole("button",{name}));
beforeEach(()=>{
  localStorage.clear();localStorage.setItem("cfop-language","vi");
  now=NOW;clock=100;
  vi.spyOn(Date,"now").mockImplementation(()=>now);
  vi.spyOn(performance,"now").mockImplementation(()=>clock);
  vi.spyOn(document,"hidden","get").mockReturnValue(false);
});
afterEach(()=>{cleanup();vi.restoreAllMocks();});

describe("combined Coach owner lifecycle",()=>{
  it("first same-tab claim refreshes immediately without cloud/focus, revokes active drill and leaves guest log/cycle local", async()=>{
    const guest=crossPracticeKey();
    saveCrossPractice(guest,{id:"guest-only",createdAt:NOW-100,elapsedMs:1000,outcome:"correct"});
    writeCrossCycle(guest,null,{id:"guest-cycle",startedAt:NOW-10000,remeasureAt:null});
    const raw=localStorage.getItem(guest);
    mount();
    expect(drill().getByText(/1 lượt đã lưu · 1 đúng tự xác nhận/)).toBeTruthy();
    expect(weekly().getByText(/Vòng Cross thiếu mốc nền/)).toBeTruthy();
    click("Mở bài luyện Cross");
    await drill().findByRole("button",{name:"Bắt đầu Cross"});
    click("Bắt đầu Cross");
    expect(drill().getByRole("button",{name:"Dừng Cross"})).toBeTruthy();
    act(()=>{expect(adoptAccountData(7)).toBe("kept");});
    expect(drill().queryByRole("button",{name:"Dừng Cross"})).toBeNull();
    expect(drill().queryByRole("button",{name:"Lưu Cross đúng"})).toBeNull();
    expect(drill().getByText(/0 lượt đã lưu · 0 đúng tự xác nhận/)).toBeTruthy();
    expect(weekly().getByText(/Ghi thêm 5 lượt 3×3 đầy đủ hợp lệ/)).toBeTruthy();
    expect(localStorage.getItem(guest)).toBe(raw);
    expect(localStorage.getItem("cfop-coach-cross-cycle-v1:guest")).not.toBeNull();
    expect(readCrossPractice(crossPracticeKey())).toEqual([]);
  });

  it("actual account-to-account adoption hides old async case results before any cloud refresh", async()=>{
    expect(adoptAccountData(7)).toBe("kept");
    const old=JSON.stringify(f2lEntries(NOW));
    localStorage.setItem("cfop-solve-history-v1",old);
    mount();
    const f2l=within(screen.getByRole("region",{name:"Nhịp ghép cặp và case F2L cuối"}));
    await f2l.findByRole("link",{name:"Ôn case F2L-04-BL"});
    act(()=>{expect(adoptAccountData(8)).toBe("switched");});
    expect(f2l.queryByRole("link",{name:"Ôn case F2L-04-BL"})).toBeNull();
    expect(weekly().getByText(/Ghi thêm 5 lượt 3×3 đầy đủ hợp lệ/)).toBeTruthy();
    expect(localStorage.getItem("cfop-stash:7:cfop-solve-history-v1")).toBe(old);
    expect(localStorage.getItem("cfop-solve-history-v1")).toBeNull();
  });

  it("other-tab owner storage event discards an unconfirmed stop and does not leak old log to new owner",async()=>{
    expect(adoptAccountData(7)).toBe("kept");
    const old=crossPracticeKey();
    saveCrossPractice(old,{id:"account-seven",createdAt:NOW-100,elapsedMs:1000,outcome:"correct"});
    const raw=localStorage.getItem(old);
    mount();
    click("Mở bài luyện Cross");
    await drill().findByRole("button",{name:"Bắt đầu Cross"});
    click("Bắt đầu Cross");now+=2000;clock+=2000;click("Dừng Cross");
    expect(drill().getByRole("button",{name:"Lưu Cross đúng"})).toBeTruthy();
    act(()=>{
      localStorage.setItem(ACCOUNT_OWNER_KEY,"8");
      window.dispatchEvent(new StorageEvent("storage",{key:ACCOUNT_OWNER_KEY,oldValue:"7",newValue:"8"}));
    });
    expect(drill().queryByRole("button",{name:"Lưu Cross đúng"})).toBeNull();
    expect(drill().getByText(/0 lượt đã lưu · 0 đúng tự xác nhận/)).toBeTruthy();
    expect(localStorage.getItem(old)).toBe(raw);
    expect(readCrossPractice(crossPracticeKey())).toEqual([]);
  });
});
