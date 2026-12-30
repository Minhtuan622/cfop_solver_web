// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { ACCOUNT_OWNER_KEY } from "./accountData";
import { clearCoachTimerRequest, createCoachTimerPath, parseCoachTimerSetup, readCoachTimerRequest } from "./coachTimerLink";

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
const searchOf = (path: string) => path.slice(path.indexOf("?"));

describe("one-use Coach Timer request", () => {
  it("only accepts supported setup values and refuses conflicts with an existing scramble link", () => {
    expect(parseCoachTimerSetup("?coach=oll")).toBe("oll");
    expect(parseCoachTimerSetup("?coach=baseline")).toBe("baseline");
    expect(createCoachTimerPath("baseline", "OLL-01")).toBeNull();
    expect(readCoachTimerRequest("?coach=baseline")).toBeNull();
    for (const bad of ["?coach=abc", "?coach=oll&coach=f2l", "?coach=f2l&event=333", "?coach=remeasure&scramble=R"]) expect(parseCoachTimerSetup(bad)).toBeNull();
    expect(readCoachTimerRequest("?coach=oll")).toBeNull();
  });

  it("matches exact tab-local token and owner, survives reload in the tab, and cannot be replayed after consumption", () => {
    localStorage.setItem(ACCOUNT_OWNER_KEY, "7");
    const search = searchOf(createCoachTimerPath("oll")!);
    expect(readCoachTimerRequest(search)).toBe("oll");
    expect(readCoachTimerRequest(search)).toBe("oll");
    expect(readCoachTimerRequest(search.replace("coach=oll", "coach=pll"))).toBeNull();
    localStorage.setItem(ACCOUNT_OWNER_KEY, "8");
    expect(readCoachTimerRequest(search)).toBeNull();
    localStorage.setItem(ACCOUNT_OWNER_KEY, "7");
    const newer = searchOf(createCoachTimerPath("remeasure")!);
    expect(readCoachTimerRequest(search)).toBeNull();
    expect(readCoachTimerRequest(newer)).toBe("remeasure");
    clearCoachTimerRequest(search);
    expect(readCoachTimerRequest(newer)).toBe("remeasure");
    clearCoachTimerRequest(newer);
    expect(readCoachTimerRequest(newer)).toBeNull();
  });
});
