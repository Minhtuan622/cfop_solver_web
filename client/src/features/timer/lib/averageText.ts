import { formatSolveResult, type SolveHistoryEntry } from "@/lib/solveHistory";
import type { MetricEvidence } from "@/lib/timerRecords";

/**
 * Chữ để dán khi khoe một average, theo kiểu csTimer: lượt cũ nhất đứng đầu,
 * lượt tốt nhất và tệ nhất bị loại nằm trong ngoặc, mỗi lượt kèm scramble.
 */
export function averageText(title: string, newestFirst: SolveHistoryEntry[], exclusions: MetricEvidence["exclusions"]) {
  const lines = [...newestFirst].reverse().map((entry, index) => {
    const result = formatSolveResult(entry).replace(/^00:/, "");
    const shown = exclusions[entry.id] ? `(${result})` : result;
    const scramble = entry.inputKind === "scramble" ? entry.input.replace(/\s+/g, " ").trim() : "";
    return `${index + 1}. ${shown}${scramble ? `   ${scramble}` : ""}`;
  });
  return [title, "", ...lines].join("\n");
}
