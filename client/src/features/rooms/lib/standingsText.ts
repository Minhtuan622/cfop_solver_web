import { formatSolveTime } from "@/lib/solveHistory";
import type { RoomStanding } from "./roomTypes";

type RoundPlayer = { accountId: number; displayName: string; currentResult?: { elapsedMs: number; penalty: "none" | "+2" | "DNF"; multiBlindScore?: number | null } | null };

/** Người đã nộp lượt này, nhanh trước, DNF cuối; MBLD xếp theo điểm rồi mới tới giờ. */
export function sortRoundResults<T extends RoundPlayer>(players: readonly T[]) {
  const ms = (player: T) => {
    const result = player.currentResult!;
    return result.penalty === "DNF" ? Number.POSITIVE_INFINITY : result.elapsedMs + (result.penalty === "+2" ? 2_000 : 0);
  };
  const score = (player: T) => player.currentResult!.multiBlindScore ?? 0;
  return players
    .filter(player => player.currentResult)
    .sort((a, b) => {
      const aDnf = a.currentResult!.penalty === "DNF";
      const bDnf = b.currentResult!.penalty === "DNF";
      // A raw MBLD score is retained even when the attempt times out. It must not outrank a valid result.
      if (aDnf || bDnf) return Number(aDnf) - Number(bDnf);
      return score(b) - score(a) || (ms(a) === ms(b) ? 0 : ms(a) < ms(b) ? -1 : 1);
    });
}

/** Bảng xếp hạng dạng chữ để dán vào nhóm chat. `resultLabel` dùng cho MBLD (không có điểm tính theo ms). */
export function standingsText(
  title: string,
  standings: readonly RoomStanding[],
  resultLabel?: (standing: RoomStanding) => string
) {
  const lines = standings.map((player, index) => {
    const result = resultLabel
      ? resultLabel(player)
      : typeof player.score === "number"
        ? formatSolveTime(player.score)
        : player.score === null
          ? "DNF"
          : "—";
    const best = !resultLabel && player.best ? ` (single ${formatSolveTime(player.best)})` : "";
    return `${index + 1}. ${player.displayName} ${result}${best}`;
  });
  return [title, ...lines].join("\n");
}
