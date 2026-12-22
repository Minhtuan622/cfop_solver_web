import { formatSolveTime } from "@/lib/solveHistory";
import type { RoomStanding } from "./roomTypes";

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
