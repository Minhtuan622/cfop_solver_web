import { useCallback, useMemo, useState } from "react";
import {
  DESK_GRID,
  DESK_MAX_COLUMNS,
  DESK_MIN_SPAN,
  readLayoutStore,
  storedDeskSchema,
  writeLayoutStore,
  type DeskColumn,
  type StoredDeskLayout,
} from "./layoutPrefs";
import { notifyCfopCloudStateChanged } from "./cloudSyncSignal";
import { useDesk } from "./useDesk";

export { DESK_GRID, DESK_MAX_COLUMNS, DESK_MIN_SPAN, type DeskColumn };

/**
 * Khối của một trang trên máy tính. `locked`: phần chính của trang, đổi chỗ được nhưng không ẩn được.
 * `hidden`: khối thêm, mặc định ẩn, người dùng tự bật lên khi sửa bố cục.
 */
export type DeskPanelDef = { id: string; locked?: boolean; hidden?: boolean };

export type DeskLayout = StoredDeskLayout;

/**
 * Chia lại độ rộng các cột cho tổng đúng 12 phần, mỗi cột ít nhất DESK_MIN_SPAN.
 * Dùng cách chia phần dư lớn nhất để cột rộng hơn vẫn rộng hơn sau khi làm tròn.
 */
export function normalizeSpans(spans: readonly number[]): number[] {
  if (!spans.length) return [];
  const count = Math.min(spans.length, Math.floor(DESK_GRID / DESK_MIN_SPAN));
  const raw = spans.slice(0, count).map(span => (Number.isFinite(span) && span > 0 ? span : DESK_MIN_SPAN));
  const free = DESK_GRID - DESK_MIN_SPAN * count;
  const extra = raw.map(span => Math.max(0, span - DESK_MIN_SPAN));
  const extraTotal = extra.reduce((sum, value) => sum + value, 0);
  const shares = extra.map(value => (extraTotal ? (value / extraTotal) * free : free / count));
  const floors = shares.map(Math.floor);
  let left = free - floors.reduce((sum, value) => sum + value, 0);
  const byRemainder = shares
    .map((share, index) => ({ index, remainder: share - floors[index] }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const item of byRemainder) {
    if (left <= 0) break;
    floors[item.index] += 1;
    left -= 1;
  }
  return floors.map(value => value + DESK_MIN_SPAN);
}

/**
 * Đưa bố cục đã lưu (hoặc bản mặc định) về dạng hợp lệ với các khối trang đang có:
 * bỏ khối không còn, bỏ trùng, khối mới (chưa có chỗ) vào cột của nó trong bản mặc định,
 * khối chính không bị ẩn, bỏ cột trống khi `keepEmpty` tắt, và chia lại độ rộng.
 */
export function normalizeDeskLayout(
  raw: DeskLayout,
  panels: readonly DeskPanelDef[],
  defaults: readonly DeskColumn[],
  { keepEmpty = false }: { keepEmpty?: boolean } = {}
): DeskLayout {
  const known = new Set(panels.map(panel => panel.id));
  const locked = new Set(panels.filter(panel => panel.locked).map(panel => panel.id));
  const seen = new Set<string>();
  const hidden = [...new Set(raw.hidden)].filter(id => known.has(id) && !locked.has(id));
  for (const id of hidden) seen.add(id);
  let columns = raw.columns.slice(0, DESK_MAX_COLUMNS).map(column => ({
    span: column.span,
    ids: column.ids.filter(id => {
      if (!known.has(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    }),
  }));
  if (!columns.length) columns = [{ span: DESK_GRID, ids: [] }];
  for (const panel of panels) {
    if (seen.has(panel.id)) continue;
    const home = defaults.findIndex(column => column.ids.includes(panel.id));
    const target = columns[Math.min(Math.max(home, 0), columns.length - 1)];
    target.ids.push(panel.id);
    seen.add(panel.id);
  }
  if (!keepEmpty) {
    const filled = columns.filter(column => column.ids.length);
    columns = filled.length ? filled : columns.slice(0, 1);
  }
  const spans = normalizeSpans(columns.map(column => column.span));
  return { columns: columns.map((column, index) => ({ span: spans[index], ids: column.ids })), hidden };
}

export function sameDeskLayout(a: DeskLayout, b: DeskLayout) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function readStoredDesk(pageId: string): DeskLayout | null {
  const parsed = storedDeskSchema.safeParse((readLayoutStore()[pageId] as { desk?: unknown } | undefined)?.desk);
  return parsed.success ? parsed.data : null;
}

function writeStoredDesk(pageId: string, desk: DeskLayout | null) {
  // Đọc lại cả kho ngay lúc ghi và chỉ thay phần máy tính, để không đè mất bố cục điện thoại vừa đồng bộ về.
  const store = readLayoutStore();
  const current = store[pageId];
  const entry: Record<string, unknown> = current && typeof current === "object" ? { ...(current as Record<string, unknown>) } : {};
  if (desk) entry.desk = desk;
  else delete entry.desk;
  writeLayoutStore({ ...store, [pageId]: entry });
  notifyCfopCloudStateChanged();
}

/**
 * Bố cục tự do của một trang trên máy tính (màn từ 1024px, dùng chuột).
 * Mặc định là bản trang tự đặt; người dùng sửa trực tiếp trên trang rồi bấm Xong để lưu.
 * `fallbackVisible` cho biết khối nào đang hiện theo bố cục chung khi chưa sửa lần nào.
 */
export function useDeskLayout(
  pageId: string,
  panels: readonly DeskPanelDef[],
  defaults: readonly DeskColumn[],
  fallbackVisible: (id: string) => boolean = () => true
) {
  const active = useDesk();
  const [stored, setStored] = useState(() => readStoredDesk(pageId));
  const [editing, setEditing] = useState(false);
  const panelKey = panels.map(panel => `${panel.id}${panel.locked ? "!" : ""}${panel.hidden ? "?" : ""}`).join("|");
  const defaultKey = JSON.stringify(defaults);

  const defaultLayout = useMemo(
    () =>
      normalizeDeskLayout(
        {
          columns: defaults.map(column => ({ span: column.span, ids: [...column.ids] })),
          hidden: panels
            .filter(panel => !panel.locked && (panel.hidden || !fallbackVisible(panel.id)))
            .map(panel => panel.id),
        },
        panels,
        defaults
      ),
    // fallbackVisible đổi theo mỗi lần render; chỉ cần tính lại khi khối hoặc kết quả hiện/ẩn đổi.
    [panelKey, defaultKey, panels.map(panel => fallbackVisible(panel.id)).join()]
  );

  const layout = useMemo(
    () => (stored ? normalizeDeskLayout(stored, panels, defaults) : defaultLayout),
    [stored, panelKey, defaultKey, defaultLayout]
  );

  const save = useCallback(
    (next: DeskLayout) => {
      const normalized = normalizeDeskLayout(next, panels, defaults);
      // Trùng bản mặc định thì xóa hẳn để trang không bị coi là đã tùy chỉnh.
      const value = sameDeskLayout(normalized, defaultLayout) ? null : normalized;
      setStored(value);
      writeStoredDesk(pageId, value);
      setEditing(false);
    },
    [pageId, panelKey, defaultKey, defaultLayout]
  );

  return {
    /** Đang ở máy tính: trang dùng bố cục tự do thay cho bố cục điện thoại/máy tính bảng. */
    active,
    layout,
    defaultLayout,
    customized: Boolean(stored),
    /**
     * Trang nên vẽ bằng bố cục tự do: đã sửa và lưu, hoặc đang sửa.
     * Chưa sửa lần nào thì trang giữ nguyên cách bày sẵn có trên máy tính.
     */
    custom: active && (Boolean(stored) || editing),
    editing: active && editing,
    startEditing: () => setEditing(true),
    cancelEditing: () => setEditing(false),
    save,
  };
}

export type DeskLayoutControls = ReturnType<typeof useDeskLayout>;
