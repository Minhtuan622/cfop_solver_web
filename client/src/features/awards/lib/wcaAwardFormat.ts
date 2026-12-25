import type { ExportAwards, ExportAwardEntry } from "@shared/wcaExport";
import type { VoteAward } from "@shared/awards";
import { formatWcaRecordValue } from "@/features/wca";
import type { Translate } from "@/lib/i18n";

/** Kết quả WCA thành chữ: FMC là số bước, MBLD là "giải được/thử thời gian", còn lại là thời gian. */
export function wcaAwardValue(eventId: string, type: "single" | "average", value: number) {
  return formatWcaRecordValue(eventId, type, value);
}

export type NomineeSuggestion = { name: string; note: string; url: string };
const SUGGESTIONS = 6;

/** Người thật lấy từ số liệu WCA để quản trị viên bấm một cái là điền xong đề cử. */
export function nomineeSuggestions(category: VoteAward, data: ExportAwards | null | undefined, t: Translate): NomineeSuggestion[] {
  if (!data) return [];
  const year = data.year;
  const picks: [ExportAwardEntry[], string][] = [];
  const fastest = (region: "vn" | "world", type: "single" | "average") => {
    const row = data[region].fastest.find(item => item.eventId === "333");
    const [first] = row?.[type] ?? [];
    if (first) picks.push([row![type], t(`awards.suggest.${region}.${type}`, { time: wcaAwardValue("333", type, first.value), year })]);
  };
  const counted = (entries: ExportAwardEntry[], key: string) => {
    const [first] = entries;
    if (first) picks.push([entries, t(key, { count: first.value, year })]);
  };
  if (category === "cuber") {
    fastest("world", "average");
    fastest("world", "single");
    counted(data.world.records, "awards.suggest.worldRecords");
  } else if (category === "vncuber") {
    fastest("vn", "average");
    fastest("vn", "single");
    counted(data.vn.medals, "awards.suggest.medals");
    counted(data.vn.records, "awards.suggest.records");
  } else if (category === "breakthrough") {
    const [improved] = data.vn.improved;
    if (improved) picks.push([data.vn.improved, t("awards.suggest.improved", { percent: (improved.value / 100).toFixed(1), year })]);
    const [rookie] = data.vn.rookie;
    if (rookie) picks.push([data.vn.rookie, t("awards.suggest.rookie", { time: wcaAwardValue("333", "average", rookie.value), year })]);
  }
  const seen = new Set<string>();
  return picks
    .flatMap(([entries, note]) => entries.map(entry => ({ entry, note })))
    .filter(({ entry }) => !seen.has(entry.personId) && Boolean(seen.add(entry.personId)))
    .slice(0, SUGGESTIONS)
    .map(({ entry, note }) => ({ name: entry.name.slice(0, 80), note, url: `https://www.worldcubeassociation.org/persons/${entry.personId}` }));
}
