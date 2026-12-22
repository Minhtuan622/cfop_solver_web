import { formatNumber } from "@/lib/locale";
export function rankText(ranks: { world: number | null; continental: number | null; country: number | null }) {
  const parts: Array<[string, number | null]> = [
    ["TG", ranks.world],
    ["CL", ranks.continental],
    ["QG", ranks.country],
  ];
  const shown = parts.filter((item): item is [string, number] => item[1] !== null);
  return shown.length ? shown.map(([label, rank]) => `${label} #${formatNumber(rank, "en-US")}`).join(" · ") : "—";
}
