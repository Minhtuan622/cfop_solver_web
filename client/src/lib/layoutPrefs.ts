import { useCallback, useState } from "react";
import { z } from "zod";
import { readStoredJson, writeStoredValue } from "./browserStorage";
import { notifyCfopCloudStateChanged } from "./cloudSyncSignal";

export const LAYOUT_PRESETS = ["focus", "balanced", "analysis"] as const;
export type LayoutPreset = (typeof LAYOUT_PRESETS)[number];

export type BlockDef = { id: string; presets: readonly LayoutPreset[] };

export type PageLayout = {
  preset: LayoutPreset;
  overrides: Record<string, boolean>;
  order: string[];
};

export const LAYOUT_STORAGE_KEY = "cfop-layout-v1";

const pageLayoutSchema = z.object({
  preset: z.enum(LAYOUT_PRESETS).catch("balanced"),
  overrides: z.record(z.string(), z.boolean()).catch({}),
  order: z.array(z.string()).catch([]),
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
  const known = new Set(defs.map(def => def.id));
  const overrides: Record<string, boolean> = {};
  for (const [id, visible] of Object.entries(value.overrides))
    if (known.has(id)) overrides[id] = visible;
  return {
    preset: value.preset,
    overrides,
    order: orderBlocks(value.order, defs),
  };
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
    reset: () => update(DEFAULT_PAGE_LAYOUT),
  };
}
