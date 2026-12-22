import { formatDate } from "@/lib/locale";
import { rollingAverage } from "@/lib/timerRecords";
import { effectiveTime, SolveHistoryEntry } from "@/lib/solveHistory";

export type ProfileProgressPoint = { day: string; timestamp: number; best: number | null; ao5: number | null };
export type ProfileProgressRange = "7d" | "30d" | "all";

function dayStart(timestamp: number) { const date = new Date(timestamp); return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime(); }

export function profileProgressByDay(entries: SolveHistoryEntry[]): ProfileProgressPoint[] {
  const ordered = [...entries].sort((left, right) => left.createdAt - right.createdAt);
  const points = new Map<number, ProfileProgressPoint>();
  // Đi một lượt: lịch sử có thể tới hàng nghìn lượt, tính lại từ đầu cho mỗi lượt sẽ làm đứng trang.
  let best: number | null = null;
  for (let index = 0; index < ordered.length; index += 1) {
    const entry = ordered[index];
    const time = effectiveTime(entry);
    if (time !== null && (best === null || time < best)) best = time;
    const timestamp = dayStart(entry.createdAt);
    const next = ordered[index + 1];
    // Mỗi ngày chỉ cần điểm sau lượt cuối cùng của ngày đó.
    if (next && dayStart(next.createdAt) === timestamp) continue;
    const day = formatDate(timestamp, "vi-VN", { day: "2-digit", month: "2-digit" });
    points.set(timestamp, { day, timestamp, best, ao5: index >= 4 ? rollingAverage(ordered.slice(index - 4, index + 1)) : null });
  }
  return Array.from(points.values());
}

export function filterProfileProgress(points: ProfileProgressPoint[], range: ProfileProgressRange, now = Date.now()) {
  if (range === "all") return points;
  const days = range === "7d" ? 7 : 30;
  return points.filter((point) => point.timestamp >= dayStart(now) - (days - 1) * 86_400_000);
}

export function meetsAo5Goal(ao5: number | null, goalMs: number | null | undefined) { return ao5 !== null && Boolean(goalMs) && ao5 <= (goalMs ?? 0); }
