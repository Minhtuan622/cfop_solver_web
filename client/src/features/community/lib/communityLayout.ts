import { useCallback, useSyncExternalStore } from "react";

/** Các khung có thể đặt ở hai bên bảng tin trên màn hình rộng. */
export const RAIL_WIDGETS = ["me", "groups", "top", "tags"] as const;
export type RailWidget = (typeof RAIL_WIDGETS)[number];
export type RailSide = "left" | "right";
export type RailItem = { id: RailWidget; side: RailSide; on: boolean };

export type CommunityLayout = {
  /** "three": cột bài kèm hai cột bên; "one": chỉ cột bài, không khung nào hai bên. */
  columns: "three" | "one";
  /** Độ rộng cột bài: vừa (36rem) hay rộng (42rem). */
  width: "normal" | "wide";
  /** Thứ tự từ trên xuống, bên nào và có hiện không. */
  widgets: RailItem[];
};

export const DEFAULT_COMMUNITY_LAYOUT: CommunityLayout = {
  columns: "three",
  width: "normal",
  widgets: [
    { id: "me", side: "left", on: true },
    { id: "groups", side: "left", on: true },
    { id: "top", side: "right", on: true },
    { id: "tags", side: "right", on: true },
  ],
};

const KEY_PREFIX = "cfop-community-layout:";
const CHANGE_EVENT = "cfop-community-layout";

export function communityLayoutKey(accountId: number | null) {
  return `${KEY_PREFIX}${accountId ?? "guest"}`;
}

/** Đọc cài đặt đã lưu, bỏ phần hỏng hay lạ và bù khung còn thiếu theo mặc định, để bản cũ vẫn dùng được khi thêm khung mới. */
export function normalizeCommunityLayout(raw: unknown): CommunityLayout {
  const value = raw && typeof raw === "object" ? (raw as Partial<Record<keyof CommunityLayout, unknown>>) : {};
  const columns = value.columns === "one" ? "one" : "three";
  const width = value.width === "wide" ? "wide" : "normal";
  const seen = new Set<RailWidget>();
  const widgets: RailItem[] = [];
  for (const item of Array.isArray(value.widgets) ? value.widgets : []) {
    if (!item || typeof item !== "object") continue;
    const { id, side, on } = item as Record<string, unknown>;
    if (!RAIL_WIDGETS.includes(id as RailWidget) || seen.has(id as RailWidget)) continue;
    seen.add(id as RailWidget);
    widgets.push({ id: id as RailWidget, side: side === "left" ? "left" : "right", on: on !== false });
  }
  for (const item of DEFAULT_COMMUNITY_LAYOUT.widgets) {
    if (!seen.has(item.id)) widgets.push({ ...item });
  }
  return { columns, width, widgets };
}

/** Khung đang hiện ở một bên, theo thứ tự đã xếp. Bố cục một cột thì hai bên đều trống. */
export function railWidgets(layout: CommunityLayout, side: RailSide, exclude: readonly RailWidget[] = []) {
  if (layout.columns === "one") return [];
  return layout.widgets.filter(item => item.on && item.side === side && !exclude.includes(item.id)).map(item => item.id);
}

/** Đổi chỗ một khung với khung liền trên (-1) hay liền dưới (+1). */
export function moveRailWidget(layout: CommunityLayout, id: RailWidget, step: -1 | 1): CommunityLayout {
  const index = layout.widgets.findIndex(item => item.id === id);
  const target = index + step;
  if (index < 0 || target < 0 || target >= layout.widgets.length) return layout;
  const widgets = [...layout.widgets];
  [widgets[index], widgets[target]] = [widgets[target]!, widgets[index]!];
  return { ...layout, widgets };
}

export function updateRailWidget(layout: CommunityLayout, id: RailWidget, patch: Partial<Omit<RailItem, "id">>): CommunityLayout {
  return { ...layout, widgets: layout.widgets.map(item => (item.id === id ? { ...item, ...patch } : item)) };
}

function read(key: string): CommunityLayout {
  try {
    const stored = window.localStorage.getItem(key);
    return normalizeCommunityLayout(stored ? JSON.parse(stored) : null);
  } catch {
    return DEFAULT_COMMUNITY_LAYOUT;
  }
}

const cache = new Map<string, { raw: string | null; layout: CommunityLayout }>();
function snapshot(key: string) {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    raw = null;
  }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.layout;
  const layout = read(key);
  cache.set(key, { raw, layout });
  return layout;
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Bố cục bảng tin của một tài khoản trên máy này (lưu trong trình duyệt), đổi ở đâu thì mọi chỗ đang dùng cập nhật theo. */
export function useCommunityLayout(accountId: number | null) {
  const key = communityLayoutKey(accountId);
  const layout = useSyncExternalStore(subscribe, () => snapshot(key), () => DEFAULT_COMMUNITY_LAYOUT);
  const save = useCallback((next: CommunityLayout | null) => {
    try {
      if (next) window.localStorage.setItem(key, JSON.stringify(next));
      else window.localStorage.removeItem(key);
    } catch {
      // Trình duyệt chặn lưu thì thôi, giữ bố cục mặc định.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, [key]);
  return [layout, save] as const;
}
