/** Lịch sử Thử thách ngày của một nội dung: tối đa `days` ngày gần nhất, cũ trước mới sau để vẽ từ trái sang phải. */
export type DailyHistoryRow = { dateKey: string; eventId: string; elapsedMs: number; penalty: "none" | "+2" | "DNF" };

export function dailyRowMs(row: Pick<DailyHistoryRow, "elapsedMs" | "penalty">) {
  if (row.penalty === "DNF") return null;
  return row.penalty === "+2" ? row.elapsedMs + 2_000 : row.elapsedMs;
}

export function dailyEventHistory(rows: readonly DailyHistoryRow[], eventId: string, days = 14) {
  const picked = rows.filter(row => row.eventId === eventId).sort((a, b) => b.dateKey.localeCompare(a.dateKey)).slice(0, days).reverse();
  const times = picked.map(dailyRowMs).filter((value): value is number => value !== null);
  const best = times.length ? Math.min(...times) : null;
  const worst = times.length ? Math.max(...times) : null;
  const mean = times.length ? times.reduce((sum, value) => sum + value, 0) / times.length : null;
  return {
    rows: picked.map(row => {
      const ms = dailyRowMs(row);
      // Cột thấp nhất vẫn cao 20% để ngày nhanh nhất không biến mất; DNF vẽ cột đầy màu nhạt.
      const height = ms === null || best === null || worst === null ? 1 : worst === best ? 0.6 : 0.2 + 0.8 * ((ms - best) / (worst - best));
      return { ...row, ms, height, best: ms !== null && ms === best };
    }),
    best,
    mean,
  };
}

/** 2026-12-21 → 21/12 */
export function shortDateKey(dateKey: string) {
  const [, month, day] = dateKey.split("-");
  return `${day}/${month}`;
}

/** Thời gian còn lại dạng H:MM:SS. */
export function formatCountdown(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Kết quả của mình ở một ngày và nội dung, nếu có trong lịch sử. */
export function dailyResultOn(rows: readonly DailyHistoryRow[], dateKey: string, eventId: string) {
  return rows.find(row => row.dateKey === dateKey && row.eventId === eventId) ?? null;
}

/** Lượt ngày dateKey nhanh hơn mọi ngày khác của nội dung này; cần ít nhất 2 ngày khác mới đáng gọi là kỷ lục. */
export function isDailyBest(rows: readonly DailyHistoryRow[], dateKey: string, eventId: string) {
  const current = dailyResultOn(rows, dateKey, eventId);
  const now = current ? dailyRowMs(current) : null;
  if (now === null) return false;
  const others = rows.filter(row => row.eventId === eventId && row.dateKey !== dateKey);
  return others.length >= 2 && others.every(row => { const ms = dailyRowMs(row); return ms === null || now < ms; });
}

/**
 * So kết quả ngày dateKey với lần chơi gần nhất trước đó của cùng nội dung.
 * diffMs âm là nhanh hơn; null khi một trong hai lượt là DNF hoặc chưa có lần trước.
 */
export function dailyCompareToPrevious(rows: readonly DailyHistoryRow[], dateKey: string, eventId: string) {
  const current = dailyResultOn(rows, dateKey, eventId);
  if (!current) return null;
  const previous = rows
    .filter(row => row.eventId === eventId && row.dateKey < dateKey)
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0];
  if (!previous) return null;
  const now = dailyRowMs(current);
  const before = dailyRowMs(previous);
  return { previousDateKey: previous.dateKey, diffMs: now === null || before === null ? null : now - before };
}
