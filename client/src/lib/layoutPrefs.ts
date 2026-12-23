import { useCallback, useMemo, useState } from "react";
import { DEVICE_TYPES, detectDeviceType, type DeviceType } from "@shared/deviceInfo";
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

export type LayoutArrangement = {
  preset: LayoutPreset;
  overrides: Record<string, boolean>;
  order: string[];
};

export type PageLayout = LayoutArrangement & {
  custom?: CustomLayout[];
  /** Bố cục riêng cho từng loại thiết bị; thiếu thì thiết bị đó dùng bố cục chung ở trên. */
  devices?: Partial<Record<DeviceType, LayoutArrangement>>;
  /** Bố cục tự do trên máy tính (chia cột, kéo thả ngay trên trang); điện thoại và máy tính bảng không dùng. */
  desk?: StoredDeskLayout;
};

/** Một cột của bố cục máy tính: độ rộng theo lưới 12 phần và các khối xếp từ trên xuống. */
export type DeskColumn = { span: number; ids: string[] };
export type StoredDeskLayout = { columns: DeskColumn[]; hidden: string[] };

export const DESK_GRID = 12;
export const DESK_MAX_COLUMNS = 4;
export const DESK_MIN_SPAN = 2;

const deskColumnSchema = z.object({
  span: z.number().int().min(1).max(DESK_GRID),
  ids: z.array(z.string().min(1).max(80)).max(40),
});

export const storedDeskSchema = z.object({
  columns: z.array(deskColumnSchema).min(1).max(DESK_MAX_COLUMNS),
  hidden: z.array(z.string().min(1).max(80)).max(40).catch([]),
});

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

const arrangementSchema = z.object({
  preset: z.enum(LAYOUT_PRESETS).catch("balanced"),
  overrides: z.record(z.string(), z.boolean()).catch({}),
  order: z.array(z.string()).catch([]),
});
function parseDevices(raw: unknown): Partial<Record<DeviceType, LayoutArrangement>> {
  const devices: Partial<Record<DeviceType, LayoutArrangement>> = {};
  if (!raw || typeof raw !== "object") return devices;
  for (const device of DEVICE_TYPES) {
    const parsed = arrangementSchema.safeParse((raw as Record<string, unknown>)[device]);
    if (parsed.success) devices[device] = parsed.data;
  }
  return devices;
}

const pageLayoutSchema = z.object({
  preset: z.enum(LAYOUT_PRESETS).catch("balanced"),
  overrides: z.record(z.string(), z.boolean()).catch({}),
  order: z.array(z.string()).catch([]),
  devices: z.unknown().optional().transform(parseDevices),
  desk: storedDeskSchema.optional().catch(undefined),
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
  const devices: Partial<Record<DeviceType, LayoutArrangement>> = {};
  for (const device of DEVICE_TYPES) {
    const own = value.devices?.[device];
    if (own) devices[device] = { preset: own.preset, overrides: knownOverrides(own.overrides, defs), order: orderBlocks(own.order, defs) };
  }
  return {
    preset: value.preset,
    overrides: knownOverrides(value.overrides, defs),
    order: orderBlocks(value.order, defs),
    ...(custom.length ? { custom } : {}),
    ...(Object.keys(devices).length ? { devices } : {}),
    ...(value.desk ? { desk: value.desk } : {}),
  };
}

/** Loại thiết bị đang dùng, cùng cách phân loại với danh sách phiên đăng nhập. iPadOS giả làm Mac nên xét thêm màn cảm ứng. */
export function currentLayoutDevice(): DeviceType {
  if (typeof navigator === "undefined") return "desktop";
  const type = detectDeviceType(navigator.userAgent);
  if (type === "desktop" && /Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1) return "tablet";
  return type;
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

/** Thứ tự trùng mặc định được lưu là [] để trang không bị coi là "đã tùy chỉnh". */
function compactLayout(layout: PageLayout, defs: readonly BlockDef[]): PageLayout {
  const defaultOrder = defs.map(def => def.id).join();
  const compactOrder = (order: string[]) => (order.join() === defaultOrder ? [] : order);
  const devices = layout.devices
    ? Object.fromEntries(Object.entries(layout.devices).map(([device, own]) => [device, { ...own, order: compactOrder(own.order) }]))
    : undefined;
  return {
    ...layout,
    order: compactOrder(layout.order),
    ...(layout.custom ? { custom: layout.custom.map(item => ({ ...item, order: compactOrder(item.order) })) } : {}),
    ...(devices ? { devices } : {}),
  };
}

function writePageLayout(pageId: string, layout: PageLayout) {
  writeLayoutStore({ ...readLayoutStore(), [pageId]: layout });
  notifyCfopCloudStateChanged();
}

/** Hoàn tác việc đặt lại: ghi lại đúng kho bố cục đã chụp trước đó. */
export function restoreLayoutStore(store: Record<string, unknown>) {
  writeLayoutStore(store);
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
    value.order.length > 0 ||
    Boolean(value.desk) ||
    DEVICE_TYPES.some(device => {
      const own = value.devices?.[device];
      return own && (own.preset !== DEFAULT_PAGE_LAYOUT.preset || Object.keys(own.overrides).length > 0 || own.order.length > 0);
    })
  );
}

/** Các loại thiết bị đang có bố cục riêng trên trang này. */
export function separateDevices(raw: unknown): DeviceType[] {
  const devices = pageLayoutSchema.safeParse(raw ?? {}).data?.devices;
  return DEVICE_TYPES.filter(device => devices?.[device]);
}

export function savedLayoutCount(raw: unknown): number {
  return pageLayoutSchema.safeParse(raw ?? {}).data?.custom?.length ?? 0;
}

function resetEntry(raw: unknown) {
  const custom = pageLayoutSchema.safeParse(raw ?? {}).data?.custom;
  // Ghi bản mặc định thay vì xóa khóa: đồng bộ tài khoản gộp theo từng trang, khóa bị xóa sẽ bị máy khác ghi lại.
  return custom?.length ? { ...DEFAULT_PAGE_LAYOUT, custom } : DEFAULT_PAGE_LAYOUT;
}

/** Đặt lại một trang về mặc định; bố cục đã lưu tên vẫn được giữ. */
export function resetStoredPageLayout(pageId: string) {
  const store = readLayoutStore();
  writeLayoutStore({ ...store, [pageId]: resetEntry(store[pageId]) });
  notifyCfopCloudStateChanged();
}

/** Đặt lại mọi trang đang tùy chỉnh (một lần ghi); bố cục đã lưu tên vẫn được giữ. */
export function resetAllStoredLayouts() {
  const store = readLayoutStore();
  const changed = Object.keys(store).filter(pageId => isPageCustomized(store[pageId]));
  if (!changed.length) return;
  writeLayoutStore({ ...store, ...Object.fromEntries(changed.map(pageId => [pageId, resetEntry(store[pageId])])) });
  notifyCfopCloudStateChanged();
}

/**
 * Gộp bố cục khi đồng bộ: trang trùng lấy bản của phía mới hơn, nhưng bố cục đã lưu tên
 * được hợp lại theo id để lưu ở máy này không bị máy kia (chưa đồng bộ) xóa mất.
 */
export function mergeLayoutStores(newer: Record<string, unknown> | undefined, older: Record<string, unknown> | undefined) {
  const merged: Record<string, unknown> = { ...older, ...newer };
  for (const pageId of Object.keys(newer ?? {})) {
    const olderValue = pageLayoutSchema.safeParse(older?.[pageId] ?? {}).data;
    const olderCustom = olderValue?.custom ?? [];
    const olderDevices = olderValue?.devices ?? {};
    if (!olderCustom.length && !Object.keys(olderDevices).length) continue;
    const entry = newer![pageId];
    const newerValue = pageLayoutSchema.safeParse(entry ?? {}).data;
    const newerCustom = newerValue?.custom ?? [];
    const ids = new Set(newerCustom.map(item => item.id));
    const custom = [...newerCustom, ...olderCustom.filter(item => !ids.has(item.id))].slice(0, MAX_CUSTOM_LAYOUTS);
    // Bố cục riêng của một loại thiết bị chỉ có ở phía cũ hơn vẫn được giữ.
    const devices = { ...olderDevices, ...(newerValue?.devices ?? {}) };
    merged[pageId] = {
      ...(entry && typeof entry === "object" ? entry : {}),
      ...(custom.length ? { custom } : {}),
      ...(Object.keys(devices).length ? { devices } : {}),
    };
  }
  return merged;
}

function newCustomId() {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Bố cục của một trang: preset, bật/tắt từng khối, thứ tự. Lưu ngay vào localStorage.
 * Mặc định mọi thiết bị dùng chung một bố cục; bật "riêng cho thiết bị này" thì loại thiết bị
 * hiện tại (điện thoại / tablet / máy tính) có bố cục của riêng nó. Bố cục đã lưu tên dùng chung.
 */
export function useLayoutPrefs(pageId: string, defs: readonly BlockDef[], deviceOverride?: DeviceType) {
  const device = useMemo(() => deviceOverride ?? currentLayoutDevice(), [deviceOverride]);
  const [stored, setStored] = useState(() => readPageLayout(pageId, defs));
  const own = stored.devices?.[device];
  const layout: PageLayout = {
    ...(own ?? { preset: stored.preset, overrides: stored.overrides, order: stored.order }),
    ...(stored.custom ? { custom: stored.custom } : {}),
  };

  const save = useCallback(
    (next: PageLayout) => {
      const normalized = normalizePageLayout(next, defs);
      setStored(normalized);
      writePageLayout(pageId, compactLayout(normalized, defs));
    },
    [pageId, defs]
  );

  // Ghi đè lên bản đang lưu (có thể vừa được đồng bộ từ máy khác), không phải bản đọc lúc mở trang.
  const fresh = () => readPageLayout(pageId, defs);
  const update = (next: PageLayout) => {
    const arrangement = { preset: next.preset, overrides: next.overrides, order: next.order };
    const current = fresh();
    const base = { ...current, custom: next.custom };
    save(own ? { ...base, devices: { ...current.devices, [device]: arrangement } } : { ...base, ...arrangement });
  };
  const setSeparate = (separate: boolean) => {
    const current = fresh();
    const devices = { ...current.devices };
    if (separate) devices[device] = { preset: layout.preset, overrides: layout.overrides, order: layout.order };
    else delete devices[device];
    save({ ...current, devices });
  };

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
    /** Có bố cục riêng thì "Đặt lại" là quay về theo bố cục chung; không thì đưa bố cục chung về mặc định. */
    reset: () => (own ? setSeparate(false) : update({ ...DEFAULT_PAGE_LAYOUT, custom: layout.custom })),
    device: {
      type: device,
      separate: Boolean(own),
      /** Bật: chép bố cục đang thấy thành bố cục riêng của thiết bị này. Tắt: quay về bố cục chung. */
      setSeparate,
    },
    custom: {
      items: layout.custom ?? [],
      activeId: (layout.custom ?? []).find(item => sameArrangement(item, layout, defs))?.id ?? null,
      canSave: (layout.custom ?? []).length < MAX_CUSTOM_LAYOUTS,
      save: (name: string) => {
        const trimmed = name.trim().slice(0, MAX_CUSTOM_NAME_LENGTH);
        const items = layout.custom ?? [];
        if (!trimmed) return;
        const existing = items.find(item => item.name.toLocaleLowerCase() === trimmed.toLocaleLowerCase());
        const arrangement = { preset: layout.preset, overrides: layout.overrides, order: layout.order };
        // Trùng tên thì ghi đè bố cục cũ thay vì tạo nút trùng.
        if (existing) return update({ ...layout, custom: items.map(item => (item === existing ? { ...item, ...arrangement } : item)) });
        if (items.length >= MAX_CUSTOM_LAYOUTS) return;
        update({ ...layout, custom: [...items, { id: newCustomId(), name: trimmed, ...arrangement }] });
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

export type DeviceLayoutControls = ReturnType<typeof useLayoutPrefs>["device"];
export type CustomLayoutControls = ReturnType<typeof useLayoutPrefs>["custom"];

function sameArrangement(item: CustomLayout, layout: PageLayout, defs: readonly BlockDef[]) {
  if (item.preset !== layout.preset) return false;
  const visibleIn = (value: Pick<PageLayout, "preset" | "overrides">) =>
    defs.map(def => isBlockVisible({ ...value, order: [] }, def)).join();
  return visibleIn(item) === visibleIn(layout) && orderBlocks(item.order, defs).join() === orderBlocks(layout.order, defs).join();
}
