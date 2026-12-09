import { useCallback, useState } from "react";
import { z } from "zod";
import { readStoredJson, writeStoredValue } from "./browserStorage";
import { notifyCfopCloudStateChanged } from "./cloudSyncSignal";

export const LAYOUT_PRESETS = ["focus", "balanced", "analysis"] as const;
export type LayoutPreset = (typeof LAYOUT_PRESETS)[number];

export type BlockDef = { id: string; presets: readonly LayoutPreset[] };

/** Bố cục người dùng tự đặt tên và lưu lại (vd. "Đi thi"), áp lại bằng một lần bấm. */
export type CustomLayout = {
  id: string;
  name: string;
  preset: LayoutPreset;
  overrides: Record<string, boolean>;
  order: string[];
};

export type PageLayout = {
  preset: LayoutPreset;
  overrides: Record<string, boolean>;
  order: string[];
  custom?: CustomLayout[];
};

export const MAX_CUSTOM_LAYOUTS = 5;
export const MAX_CUSTOM_NAME_LENGTH = 24;

export const LAYOUT_STORAGE_KEY = "cfop-layout-v1";

const customLayoutSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(MAX_CUSTOM_NAME_LENGTH),
  preset: z.enum(LAYOUT_PRESETS).catch("balanced"),
  overrides: z.record(z.string(), z.boolean()).catch({}),
  order: z.array(z.string()).catch([]),
});

const pageLayoutSchema = z.object({
  preset: z.enum(LAYOUT_PRESETS).catch("balanced"),
  overrides: z.record(z.string(), z.boolean()).catch({}),
  order: z.array(z.string()).catch([]),
  custom: z
    .array(z.unknown())
    .catch([])
    .transform(items =>
      items
        .map(item => customLayoutSchema.safeParse(item))
        .flatMap(result => (result.success ? [result.data] : []))
        .slice(0, MAX_CUSTOM_LAYOUTS)
    )
    .optional(),
});

const storeSchema = z.record(z.string(), z.unknown()).catch({});

export const DEFAULT_PAGE_LAYOUT: PageLayout = {
  preset: "balanced",
  overrides: {},
  order: [],
};

export function normalizePageLayout(
  raw: unknown,
  defs: readonly BlockDef[]
): PageLayout {
  const parsed = pageLayoutSchema.safeParse(raw ?? {});
  const value = parsed.success ? parsed.data : DEFAULT_PAGE_LAYOUT;
  const custom = (value.custom ?? []).map(item => ({
    ...item,
    overrides: knownOverrides(item.overrides, defs),
    order: orderBlocks(item.order, defs),
  }));
  return {
    preset: value.preset,
    overrides: knownOverrides(value.overrides, defs),
    order: orderBlocks(value.order, defs),
    ...(custom.length ? { custom } : {}),
  };
}

function knownOverrides(raw: Record<string, boolean>, defs: readonly BlockDef[]) {
  const known = new Set(defs.map(def => def.id));
  const overrides: Record<string, boolean> = {};
  for (const [id, visible] of Object.entries(raw))
    if (known.has(id)) overrides[id] = visible;
  return overrides;
}

/** Giữ thứ tự đã lưu cho khối còn tồn tại; khối mới xuất hiện sau cùng theo thứ tự mặc định. */
export function orderBlocks(
  saved: readonly string[],
  defs: readonly BlockDef[]
): string[] {
  const known = new Set(defs.map(def => def.id));
  const kept = [...new Set(saved)].filter(id => known.has(id));
  return [...kept, ...defs.map(def => def.id).filter(id => !kept.includes(id))];
}

export function isBlockVisible(layout: PageLayout, def: BlockDef): boolean {
  return layout.overrides[def.id] ?? def.presets.includes(layout.preset);
}

/** Toàn bộ bố cục của mọi trang, dùng để đồng bộ tài khoản. */
export function readLayoutStore(): Record<string, unknown> {
  return storeSchema.parse(readStoredJson<unknown>(LAYOUT_STORAGE_KEY, {}));
}

export function writeLayoutStore(store: Record<string, unknown>) {
  writeStoredValue(LAYOUT_STORAGE_KEY, JSON.stringify(store));
}

export function readPageLayout(pageId: string, defs: readonly BlockDef[]): PageLayout {
  return normalizePageLayout(readLayoutStore()[pageId], defs);
}

function writePageLayout(pageId: string, layout: PageLayout) {
  writeLayoutStore({ ...readLayoutStore(), [pageId]: layout });
  notifyCfopCloudStateChanged();
}

/** Trang nào đang có bố cục khác mặc định (đã đổi preset/khối/thứ tự). Bố cục đã lưu tên không tính. */
export function isPageCustomized(raw: unknown): boolean {
  const parsed = pageLayoutSchema.safeParse(raw ?? {});
  if (!parsed.success) return false;
  const value = parsed.data;
  return (
    value.preset !== DEFAULT_PAGE_LAYOUT.preset ||
    Object.keys(value.overrides).length > 0 ||
    value.order.length > 0
  );
}

export function savedLayoutCount(raw: unknown): number {
  return pageLayoutSchema.safeParse(raw ?? {}).data?.custom?.length ?? 0;
}

/** Đặt lại một trang về mặc định. `keepCustom`: giữ các bố cục đã lưu tên. */
export function resetStoredPageLayout(pageId: string, keepCustom = false) {
  const store = readLayoutStore();
  const custom = keepCustom ? pageLayoutSchema.safeParse(store[pageId] ?? {}).data?.custom : undefined;
  // Ghi bản mặc định thay vì xóa khóa: đồng bộ tài khoản gộp theo từng trang, khóa bị xóa sẽ bị máy khác ghi lại.
  writeLayoutStore({ ...store, [pageId]: custom?.length ? { ...DEFAULT_PAGE_LAYOUT, custom } : DEFAULT_PAGE_LAYOUT });
  notifyCfopCloudStateChanged();
}

/** Đặt lại mọi trang; bố cục đã lưu tên vẫn được giữ. */
export function resetAllStoredLayouts() {
  for (const pageId of Object.keys(readLayoutStore())) resetStoredPageLayout(pageId, true);
}

function newCustomId() {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Bố cục của một trang: preset, bật/tắt từng khối, thứ tự. Lưu ngay vào localStorage. */
export function useLayoutPrefs(pageId: string, defs: readonly BlockDef[]) {
  const [layout, setLayout] = useState(() => readPageLayout(pageId, defs));

  const update = useCallback(
    (next: PageLayout) => {
      const normalized = normalizePageLayout(next, defs);
      setLayout(normalized);
      writePageLayout(pageId, normalized);
    },
    [pageId, defs]
  );

  const orderedDefs = orderBlocks(layout.order, defs)
    .map(id => defs.find(def => def.id === id))
    .filter((def): def is BlockDef => Boolean(def));

  return {
    layout,
    orderedDefs,
    isVisible: (id: string) => {
      const def = defs.find(item => item.id === id);
      return def ? isBlockVisible(layout, def) : false;
    },
    setPreset: (preset: LayoutPreset) =>
      update({ ...layout, preset, overrides: {} }),
    setVisible: (id: string, visible: boolean) =>
      update({ ...layout, overrides: { ...layout.overrides, [id]: visible } }),
    setOrder: (order: string[]) => update({ ...layout, order }),
    reset: () => update({ ...DEFAULT_PAGE_LAYOUT, custom: layout.custom }),
    custom: {
      items: layout.custom ?? [],
      activeId: (layout.custom ?? []).find(item => sameArrangement(item, layout, defs))?.id ?? null,
      canSave: (layout.custom ?? []).length < MAX_CUSTOM_LAYOUTS,
      save: (name: string) => {
        const trimmed = name.trim().slice(0, MAX_CUSTOM_NAME_LENGTH);
        const items = layout.custom ?? [];
        if (!trimmed || items.length >= MAX_CUSTOM_LAYOUTS) return;
        const entry: CustomLayout = { id: newCustomId(), name: trimmed, preset: layout.preset, overrides: layout.overrides, order: layout.order };
        update({ ...layout, custom: [...items, entry] });
      },
      apply: (id: string) => {
        const entry = layout.custom?.find(item => item.id === id);
        if (entry) update({ ...layout, preset: entry.preset, overrides: entry.overrides, order: entry.order });
      },
      remove: (id: string) =>
        update({ ...layout, custom: (layout.custom ?? []).filter(item => item.id !== id) }),
    },
  };
}

export type CustomLayoutControls = ReturnType<typeof useLayoutPrefs>["custom"];

function sameArrangement(item: CustomLayout, layout: PageLayout, defs: readonly BlockDef[]) {
  if (item.preset !== layout.preset) return false;
  const visibleIn = (value: Pick<PageLayout, "preset" | "overrides">) =>
    defs.map(def => isBlockVisible({ ...value, order: [] }, def)).join();
  return visibleIn(item) === visibleIn(layout) && orderBlocks(item.order, defs).join() === orderBlocks(layout.order, defs).join();
}
