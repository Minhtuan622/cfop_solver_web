import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_PAGE_LAYOUT,
  LAYOUT_STORAGE_KEY,
  isBlockVisible,
  currentLayoutDevice,
  isPageCustomized,
  separateDevices,
  mergeLayoutStores,
  readLayoutStore,
  resetAllStoredLayouts,
  resetStoredPageLayout,
  useLayoutPrefs,
  normalizePageLayout,
  orderBlocks,
  type BlockDef,
} from "./layoutPrefs";

const defs: BlockDef[] = [
  { id: "a", presets: ["focus", "balanced", "analysis"] },
  { id: "b", presets: ["balanced", "analysis"] },
  { id: "c", presets: ["analysis"] },
];

describe("layoutPrefs", () => {
  it("falls back to defaults for corrupt data", () => {
    expect(normalizePageLayout("x", defs)).toEqual({
      preset: "balanced",
      overrides: {},
      order: ["a", "b", "c"],
    });
    expect(
      normalizePageLayout({ preset: "nope", overrides: 3, order: null }, defs)
        .preset
    ).toBe("balanced");
  });

  it("appends new blocks and drops unknown ones from the saved order", () => {
    expect(orderBlocks(["c", "zzz", "a"], defs)).toEqual(["c", "a", "b"]);
  });

  it("resolves visibility from preset unless overridden", () => {
    const layout = normalizePageLayout(
      { preset: "focus", overrides: { c: true, a: false, gone: true } },
      defs
    );
    expect(layout.overrides).toEqual({ c: true, a: false });
    expect(defs.map(def => isBlockVisible(layout, def))).toEqual([
      false,
      false,
      true,
    ]);
  });
});

describe("saved layouts and resets", () => {
  beforeEach(() => localStorage.clear());

  it("keeps valid saved layouts, drops broken ones and caps the list", () => {
    const valid = (n: number) => ({ id: `id${n}`, name: `L${n}`, preset: "focus", overrides: { b: true, gone: true }, order: ["c"] });
    const layout = normalizePageLayout(
      { preset: "balanced", custom: [{ id: "", name: "x" }, { id: "bad", name: "  " }, ...[1, 2, 3, 4, 5, 6].map(valid)] },
      defs
    );
    expect(layout.custom?.map(item => item.id)).toEqual(["id1", "id2", "id3", "id4", "id5"]);
    expect(layout.custom?.[0].overrides).toEqual({ b: true });
    expect(layout.custom?.[0].order).toEqual(["c", "a", "b"]);
  });

  it("saves, applies and removes a named layout, and reset keeps it", () => {
    const { result } = renderHook(() => useLayoutPrefs("page", defs));
    act(() => result.current.setPreset("focus"));
    act(() => result.current.setVisible("c", true));
    act(() => result.current.custom.save("  Đi thi  "));
    const saved = result.current.custom.items[0];
    expect(saved).toMatchObject({ name: "Đi thi", preset: "focus", overrides: { c: true } });
    expect(result.current.custom.activeId).toBe(saved.id);

    act(() => result.current.reset());
    expect(result.current.layout.preset).toBe("balanced");
    expect(result.current.custom.activeId).toBeNull();
    expect(result.current.custom.items).toHaveLength(1);

    act(() => result.current.custom.apply(saved.id));
    expect(result.current.isVisible("c")).toBe(true);
    expect(result.current.isVisible("b")).toBe(false);
    expect(JSON.parse(localStorage.getItem(LAYOUT_STORAGE_KEY) ?? "{}").page.custom).toHaveLength(1);

    act(() => result.current.custom.remove(saved.id));
    expect(result.current.custom.items).toEqual([]);
  });

  it("refuses an empty name and a sixth layout", () => {
    const { result } = renderHook(() => useLayoutPrefs("page", defs));
    act(() => result.current.custom.save("   "));
    expect(result.current.custom.items).toEqual([]);
    for (const n of [1, 2, 3, 4, 5, 6]) act(() => result.current.custom.save(`L${n}`));
    expect(result.current.custom.items).toHaveLength(5);
    expect(result.current.custom.canSave).toBe(false);
  });

  it("resets stored pages to the default value (not deleted, so sync can't bring them back)", () => {
    localStorage.setItem(
      LAYOUT_STORAGE_KEY,
      JSON.stringify({
        timer: { preset: "focus", overrides: {}, order: [], custom: [{ id: "x", name: "Thi", preset: "focus", overrides: {}, order: [] }] },
        history: { preset: "analysis", overrides: { a: false }, order: ["b"] },
      })
    );
    expect(isPageCustomized(readLayoutStore().history)).toBe(true);
    resetStoredPageLayout("history");
    expect(readLayoutStore().history).toEqual(DEFAULT_PAGE_LAYOUT);
    expect(isPageCustomized(readLayoutStore().history)).toBe(false);
    expect(isPageCustomized(readLayoutStore().timer)).toBe(true);

    resetAllStoredLayouts();
    const timer = readLayoutStore().timer as { preset: string; custom: unknown[] };
    expect(timer.preset).toBe("balanced");
    expect(timer.custom).toHaveLength(1);
    expect(isPageCustomized(undefined)).toBe(false);
  });
});

describe("layout review fixes", () => {
  beforeEach(() => localStorage.clear());

  it("stores the default order as [] so a reset page is not 'customized'", () => {
    const { result } = renderHook(() => useLayoutPrefs("page", defs));
    act(() => result.current.setOrder(["c", "a", "b"]));
    expect(isPageCustomized(readLayoutStore().page)).toBe(true);
    act(() => result.current.reset());
    expect(isPageCustomized(readLayoutStore().page)).toBe(false);
    act(() => result.current.custom.save("Thi"));
    expect(isPageCustomized(readLayoutStore().page)).toBe(false);
    expect(result.current.orderedDefs.map(def => def.id)).toEqual(["a", "b", "c"]);
  });

  it("overwrites a saved layout with the same name instead of adding a duplicate", () => {
    const { result } = renderHook(() => useLayoutPrefs("page", defs));
    act(() => result.current.custom.save("Thi"));
    act(() => result.current.setPreset("analysis"));
    act(() => result.current.custom.save("thi"));
    expect(result.current.custom.items).toHaveLength(1);
    expect(result.current.custom.items[0]).toMatchObject({ name: "Thi", preset: "analysis" });
  });

  it("sync keeps the newer page layout but unites saved layouts by id", () => {
    const saved = (id: string) => ({ id, name: id, preset: "focus", overrides: {}, order: [] });
    const newer = { timer: { preset: "analysis", overrides: {}, order: [], custom: [saved("b")] }, daily: { preset: "focus" } };
    const older = { timer: { preset: "focus", overrides: {}, order: [], custom: [saved("a"), saved("b")] }, history: { preset: "focus" } };
    const merged = mergeLayoutStores(newer, older) as Record<string, { preset: string; custom?: { id: string }[] }>;
    expect(merged.timer.preset).toBe("analysis");
    expect(merged.timer.custom?.map(item => item.id)).toEqual(["b", "a"]);
    expect(merged.history.preset).toBe("focus");
    expect(merged.daily).toEqual({ preset: "focus" });
  });
});

describe("per-device layouts", () => {
  beforeEach(() => localStorage.clear());

  it("phone gets its own layout only after switching it on; other devices keep the shared one", () => {
    const phone = renderHook(() => useLayoutPrefs("page", defs, "phone"));
    act(() => phone.result.current.setPreset("focus"));
    expect(phone.result.current.device.separate).toBe(false);
    act(() => phone.result.current.device.setSeparate(true));
    expect(phone.result.current.layout.preset).toBe("focus");
    act(() => phone.result.current.setPreset("analysis"));
    act(() => phone.result.current.setVisible("a", false));

    const desktop = renderHook(() => useLayoutPrefs("page", defs, "desktop"));
    expect(desktop.result.current.device.separate).toBe(false);
    expect(desktop.result.current.layout.preset).toBe("focus");
    expect(desktop.result.current.isVisible("a")).toBe(true);

    const phoneAgain = renderHook(() => useLayoutPrefs("page", defs, "phone"));
    expect(phoneAgain.result.current.layout.preset).toBe("analysis");
    expect(phoneAgain.result.current.isVisible("a")).toBe(false);
    expect(separateDevices(readLayoutStore().page)).toEqual(["phone"]);
  });

  it("saved layouts are shared across devices and switching off returns to the shared layout", () => {
    const tablet = renderHook(() => useLayoutPrefs("page", defs, "tablet"));
    act(() => tablet.result.current.device.setSeparate(true));
    act(() => tablet.result.current.setPreset("focus"));
    act(() => tablet.result.current.custom.save("Thi"));
    const desktop = renderHook(() => useLayoutPrefs("page", defs, "desktop"));
    expect(desktop.result.current.custom.items.map(item => item.name)).toEqual(["Thi"]);
    act(() => tablet.result.current.device.setSeparate(false));
    expect(tablet.result.current.layout.preset).toBe("balanced");
    expect(separateDevices(readLayoutStore().page)).toEqual([]);
  });

  it("a device layout counts as customized and Settings reset clears it", () => {
    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify({ page: { preset: "balanced", overrides: {}, order: [], devices: { phone: { preset: "focus", overrides: {}, order: [] }, bogus: 1 } } }));
    expect(isPageCustomized(readLayoutStore().page)).toBe(true);
    resetStoredPageLayout("page");
    expect(separateDevices(readLayoutStore().page)).toEqual([]);
  });

  it("detects the device like the session list, iPad included", () => {
    const ua = vi.spyOn(navigator, "userAgent", "get");
    let touchPoints = 0;
    Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, get: () => touchPoints });
    ua.mockReturnValue("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148");
    expect(currentLayoutDevice()).toBe("phone");
    ua.mockReturnValue("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15");
    touchPoints = 5;
    expect(currentLayoutDevice()).toBe("tablet");
    touchPoints = 0;
    expect(currentLayoutDevice()).toBe("desktop");
    ua.mockRestore();
    delete (navigator as { maxTouchPoints?: number }).maxTouchPoints;
  });

  it("switching on alone is not 'customized'; reset on a separate device follows the shared layout again", () => {
    const phone = renderHook(() => useLayoutPrefs("page", defs, "phone"));
    act(() => phone.result.current.device.setSeparate(true));
    expect(isPageCustomized(readLayoutStore().page)).toBe(false);
    act(() => phone.result.current.setPreset("focus"));
    expect(isPageCustomized(readLayoutStore().page)).toBe(true);
    act(() => phone.result.current.reset());
    expect(phone.result.current.device.separate).toBe(false);
    expect(separateDevices(readLayoutStore().page)).toEqual([]);
  });

  it("an open page keeps device layouts that sync wrote after it opened", () => {
    const desktop = renderHook(() => useLayoutPrefs("page", defs, "desktop"));
    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify({ page: { preset: "balanced", overrides: {}, order: [], devices: { phone: { preset: "focus", overrides: {}, order: [] } } } }));
    act(() => desktop.result.current.setVisible("a", false));
    expect(separateDevices(readLayoutStore().page)).toEqual(["phone"]);
  });

  it("sync keeps a device layout that only the older side has", () => {
    const own = { preset: "focus", overrides: {}, order: [] };
    const merged = mergeLayoutStores(
      { page: { preset: "analysis", overrides: {}, order: [], devices: { desktop: own } } },
      { page: { preset: "balanced", overrides: {}, order: [], devices: { phone: own } } }
    );
    expect(separateDevices(merged.page)).toEqual(["phone", "desktop"]);
    expect((merged.page as { preset: string }).preset).toBe("analysis");
  });
});
