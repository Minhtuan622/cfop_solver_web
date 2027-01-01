// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { resolveNavGroups, resolvePhoneTabs } from "@/components/nav/navCustomize";
import { visibleFinderGroups } from "@/components/nav/featureFinderDestinations";
import { DEFAULT_NAV_CUSTOM } from "./navCustom";
import { readFeaturesOff, writeFeaturesOff } from "./siteFeatures";

afterEach(() => {
  writeFeaturesOff([]);
});

describe("tính năng đang tắt", () => {
  it("được nhớ trên máy và bỏ khi bật lại", () => {
    writeFeaturesOff(["rooms", "chat"]);
    expect([...readFeaturesOff()]).toEqual(["chat", "rooms"]);
    writeFeaturesOff([]);
    expect(readFeaturesOff().size).toBe(0);
  });

  it("biến mất khỏi mọi thanh điều hướng và mục lục", () => {
    const off = new Set(["community", "chat", "rooms", "daily", "podium", "awards"] as const);
    for (const style of ["classic", "center", "side"] as const) {
      const hrefs = [
        ...resolveNavGroups(style, { ...DEFAULT_NAV_CUSTOM, pinned: ["/daily"] }, off).groups.flatMap(group => [...group.items, ...(group.sections?.flatMap(part => part.items) ?? [])]),
        ...resolvePhoneTabs(style, ["/timer", "/community"], off),
        ...visibleFinderGroups({ signedIn: true, admin: true, wide: true, off }).flatMap(group => group.entries),
      ].map(item => item.href);
      expect(hrefs.filter(href => /^\/(community|rooms|daily|podium|awards)/.test(href))).toEqual([]);
      expect(hrefs).toContain("/timer");
    }
  });

  it("không đổi gì khi không tắt gì", () => {
    expect(resolveNavGroups("classic", DEFAULT_NAV_CUSTOM, new Set()).groups).toEqual(resolveNavGroups("classic", DEFAULT_NAV_CUSTOM).groups);
  });
});
