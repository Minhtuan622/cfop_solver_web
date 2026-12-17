import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { normalizeDeskLayout, normalizeSpans, useDeskLayout, type DeskColumn, type DeskPanelDef } from "./deskLayout";
import { LAYOUT_STORAGE_KEY, isPageCustomized, normalizePageLayout, readLayoutStore, useLayoutPrefs, type BlockDef } from "./layoutPrefs";
import { addDeskColumn, moveDeskPanel, resizeDeskColumns } from "@/components/common/DeskLayoutEditor";

const panels: DeskPanelDef[] = [{ id: "main", locked: true }, { id: "a" }, { id: "b" }, { id: "extra", hidden: true }];
const defaults: DeskColumn[] = [
  { span: 5, ids: ["main"] },
  { span: 7, ids: ["a", "b", "extra"] },
];

function stubDesk(matches: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

describe("normalizeSpans", () => {
  it("always sums to 12 with each column at least 2 parts", () => {
    for (const spans of [[1], [5, 7], [1, 1, 1, 1], [3, 3, 3], [10, 10], [0, 12], [Number.NaN, 4]]) {
      const result = normalizeSpans(spans);
      expect(result.reduce((sum, value) => sum + value, 0)).toBe(12);
      expect(Math.min(...result)).toBeGreaterThanOrEqual(2);
    }
  });

  it("keeps a valid split as it is", () => {
    expect(normalizeSpans([5, 7])).toEqual([5, 7]);
    expect(normalizeSpans([3, 3, 6])).toEqual([3, 3, 6]);
  });
});

describe("normalizeDeskLayout", () => {
  it("drops unknown and duplicate panels and puts missing ones back in their default column", () => {
    const result = normalizeDeskLayout(
      { columns: [{ span: 6, ids: ["zzz", "a", "a"] }, { span: 6, ids: ["main"] }], hidden: [] },
      panels,
      defaults
    );
    expect(result.columns).toEqual([
      { span: 6, ids: ["a"] },
      { span: 6, ids: ["main", "b", "extra"] },
    ]);
  });

  it("never hides the main panel and drops empty columns", () => {
    const result = normalizeDeskLayout(
      { columns: [{ span: 4, ids: ["main"] }, { span: 4, ids: [] }, { span: 4, ids: ["a"] }], hidden: ["main", "b", "extra"] },
      panels,
      defaults
    );
    expect(result.hidden).toEqual(["b", "extra"]);
    expect(result.columns).toEqual([
      { span: 6, ids: ["main"] },
      { span: 6, ids: ["a"] },
    ]);
  });

  it("can keep an empty column while editing", () => {
    const result = normalizeDeskLayout(
      { columns: [{ span: 4, ids: [] }, { span: 8, ids: ["main", "a", "b", "extra"] }], hidden: [] },
      panels,
      defaults,
      { keepEmpty: true }
    );
    expect(result.columns.map(column => column.ids.length)).toEqual([0, 4]);
  });
});

describe("desk layout editing helpers", () => {
  const start = normalizeDeskLayout({ columns: defaults, hidden: [] }, panels, defaults);

  it("adds a column by taking room from the widest one", () => {
    const next = addDeskColumn(start)!;
    expect(next.columns).toHaveLength(3);
    expect(next.columns.reduce((sum, column) => sum + column.span, 0)).toBe(12);
    expect(next.columns[2].ids).toEqual([]);
  });

  it("moves a panel between columns and before another panel", () => {
    const next = moveDeskPanel(start, "b", 0, "main");
    expect(next.columns[0].ids).toEqual(["b", "main"]);
    expect(next.columns[1].ids).toEqual(["a", "extra"]);
  });

  it("resizes two neighbouring columns without going under the minimum", () => {
    expect(resizeDeskColumns(start, 0, 8).columns.map(column => column.span)).toEqual([8, 4]);
    expect(resizeDeskColumns(start, 0, 11).columns.map(column => column.span)).toEqual([10, 2]);
    expect(resizeDeskColumns(start, 0, 0).columns.map(column => column.span)).toEqual([2, 10]);
  });
});

describe("useDeskLayout", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it("starts from the page default and hides extra panels", () => {
    stubDesk(true);
    const { result } = renderHook(() => useDeskLayout("page", panels, defaults));
    expect(result.current.active).toBe(true);
    expect(result.current.custom).toBe(false);
    expect(result.current.layout.hidden).toEqual(["extra"]);
    expect(result.current.layout.columns.map(column => column.span)).toEqual([5, 7]);
  });

  it("follows the shared show/hide choice until the desktop layout is edited", () => {
    stubDesk(true);
    const { result } = renderHook(() => useDeskLayout("page", panels, defaults, id => id !== "a"));
    expect(result.current.layout.hidden).toEqual(["a", "extra"]);
  });

  it("is off on phones and tablets", () => {
    stubDesk(false);
    const { result } = renderHook(() => useDeskLayout("page", panels, defaults));
    expect(result.current.active).toBe(false);
    act(() => result.current.startEditing());
    expect(result.current.editing).toBe(false);
    expect(result.current.custom).toBe(false);
  });

  it("saves only the desktop part and keeps the phone layout", () => {
    stubDesk(true);
    const defs: BlockDef[] = [
      { id: "a", presets: ["focus", "balanced", "analysis"] },
      { id: "b", presets: ["balanced", "analysis"] },
    ];
    const prefs = renderHook(() => useLayoutPrefs("page", defs));
    act(() => prefs.result.current.setVisible("b", false));

    const { result } = renderHook(() => useDeskLayout("page", panels, defaults));
    act(() => result.current.startEditing());
    expect(result.current.custom).toBe(true);
    act(() => result.current.save(moveDeskPanel(result.current.layout, "a", 0)));
    expect(result.current.editing).toBe(false);
    expect(result.current.customized).toBe(true);
    expect(result.current.layout.columns[0].ids).toEqual(["main", "a"]);

    const stored = readLayoutStore().page as Record<string, unknown>;
    expect(stored.overrides).toEqual({ b: false });
    expect(isPageCustomized(stored)).toBe(true);
    expect(normalizePageLayout(stored, defs).desk?.columns[0].ids).toEqual(["main", "a"]);

    // Đổi bố cục điện thoại sau đó vẫn giữ phần máy tính.
    act(() => prefs.result.current.setVisible("a", false));
    expect((readLayoutStore().page as { desk?: unknown }).desk).toBeTruthy();
  });

  it("removes the saved desktop layout when it matches the default again", () => {
    stubDesk(true);
    localStorage.setItem(
      LAYOUT_STORAGE_KEY,
      JSON.stringify({ page: { preset: "balanced", overrides: {}, order: [], desk: { columns: [{ span: 12, ids: ["main", "a", "b"] }], hidden: ["extra"] } } })
    );
    const { result } = renderHook(() => useDeskLayout("page", panels, defaults));
    expect(result.current.customized).toBe(true);
    act(() => result.current.save(result.current.defaultLayout));
    expect(result.current.customized).toBe(false);
    expect((readLayoutStore().page as { desk?: unknown }).desk).toBeUndefined();
  });

  it("ignores a broken saved desktop layout", () => {
    stubDesk(true);
    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify({ page: { desk: { columns: "x" } } }));
    const { result } = renderHook(() => useDeskLayout("page", panels, defaults));
    expect(result.current.customized).toBe(false);
    expect(result.current.layout.columns).toHaveLength(2);
  });
});
