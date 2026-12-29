import { recordTone, type WcaLiveRow } from "@shared/wcaLive";

export const LIVE_VISIBLE_ROWS = 100;

export type LiveStat = { key: "average" | "best"; recordKey: "averageRecord" | "singleRecord" };

/** The stat that ranks the round comes first and is bold, like WCA Live. */
export function liveStats(attemptCount: number, sortBy: "average" | "best", eventId: string): LiveStat[] {
  const best: LiveStat = { key: "best", recordKey: "singleRecord" };
  const average: LiveStat = { key: "average", recordKey: "averageRecord" };
  if (attemptCount < 3 || eventId === "333mbf") return [best];
  return sortBy === "best" ? [best, average] : [average, best];
}

export function rankTone(row: WcaLiveRow): string {
  if (row.advancing) return "bg-tile-green text-on-tile";
  if (row.advancingQuestionable) return "bg-tile-yellow text-on-tile-light";
  return "text-muted";
}

const RECORD_TONES = {
  world: "bg-tile-red text-on-tile",
  continental: "bg-tile-yellow text-on-tile-light",
  national: "bg-tile-green text-on-tile",
  personal: "bg-surface-3 text-muted",
} as const;

export const recordClass = (tag: string) => RECORD_TONES[recordTone(tag)];

export function countryName(iso2: string | null, language: string): string {
  if (!iso2) return "";
  try {
    return new Intl.DisplayNames([language], { type: "region" }).of(iso2.toUpperCase()) ?? iso2;
  } catch {
    return iso2;
  }
}

export const hasResult = (row: WcaLiveRow) => row.attempts.some(attempt => attempt.text !== null);

/**
 * The projector board is drawn for a wide venue screen: rank, name, country and the two results take
 * 448px plus 39% of the width, and every attempt needs its own column of 30px digits (wider past a minute).
 * Without the country column the name takes 30%.
 */
export function projectorScale(width: number, attemptCount: number, rows: ReadonlyArray<{ attempts: ReadonlyArray<{ text: string | null }> }>, country = true): number {
  if (width <= 0) return 1;
  const long = rows.some(row => row.attempts.some(attempt => attempt.text?.includes(":")));
  return Math.min(1, width / ((448 + attemptCount * (long ? 165 : 125)) / (country ? 0.61 : 0.7)));
}

/** Định danh ổn định của từng hàng: hạng đổi khi có số mới nên không dùng hạng để nhận ra người. */
export function liveRowKeys(rows: readonly WcaLiveRow[]): string[] {
  const seen = new Map<string, number>();
  return rows.map(row => {
    const base = row.wcaId ?? `${row.name}|${row.countryIso2 ?? ""}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return count === 1 ? base : `${base}#${count}`;
  });
}

/** Cỡ chữ 30px của bảng trình chiếu thu lại không được dưới mức này; nhỏ hơn thì chuyển sang bảng gọn. */
export const BOARD_TEXT_PX = 30;
export const MIN_BOARD_TEXT_PX = 14;
export const BOARD_ROW_PX = 64;
export const BOARD_HEAD_PX = 48;
const MIN_BOARD_ROWS = 3;
export const COMPACT = { row: 44, head: 32 } as const;
export const COMPACT_LARGE = { row: 56, head: 40 } as const;

export type BoardFit =
  | { kind: "board"; country: boolean; scale: number; rows: number }
  | { kind: "compact"; large: boolean; bothStats: boolean; rows: number };

/**
 * Bảng đủ cột khi chữ còn đọc được; chật hơn thì bỏ cột quốc gia; vẫn chật thì chỉ còn hạng, tên, kết quả
 * và mở từng người để xem các lượt. Kích thước tính theo cỡ chữ gốc 16px.
 */
export function boardFit(width: number, height: number, attemptCount: number, rows: Parameters<typeof projectorScale>[2]): BoardFit {
  // Chưa đo được khung (lần vẽ đầu) thì coi như màn chiếu.
  if (width <= 0 || height <= 0) return { kind: "board", country: true, scale: 1, rows: 10 };
  for (const country of [true, false]) {
    const scale = projectorScale(width, attemptCount, rows, country);
    const fit = Math.floor((height / scale - BOARD_HEAD_PX) / BOARD_ROW_PX);
    if (scale * BOARD_TEXT_PX >= MIN_BOARD_TEXT_PX && fit >= MIN_BOARD_ROWS) return { kind: "board", country, scale, rows: fit };
  }
  const large = width >= 600 && height >= 480;
  const size = large ? COMPACT_LARGE : COMPACT;
  return { kind: "compact", large, bothStats: width >= 480, rows: Math.max(1, Math.floor((height - size.head) / size.row)) };
}

/** Trang đang xem tính từ hàng đầu trang, để đổi kích thước hay bớt hàng không nhảy sang chỗ khác. */
export function pageOf(firstRow: number, perPage: number, total: number): { page: number; pageCount: number } {
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  return { page: Math.min(pageCount - 1, Math.floor(Math.max(0, firstRow) / perPage)), pageCount };
}
