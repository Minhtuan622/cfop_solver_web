import { EXPORT_EVENT_IDS, type ExportAwardEntry, type ExportAwardFastest, type ExportAwards, type ExportRankType } from "../../../shared/wcaExport";

/** Số người đồng hạng tối đa được giữ cho một hạng mục. */
const TIE_LIMIT = 10;
/** Giải tiến bộ nhất chỉ xét người đã có average 3x3 dưới 30 giây trước năm đó, để người mới thi lần đầu không lấn át. */
export const IMPROVED_BASELINE_CENTISECONDS = 3000;

export type AwardResultRow = {
  eventId: string;
  personId: string;
  competitionId: string;
  year: number;
  best: number;
  average: number;
  singleTag: string;
  averageTag: string;
  vn: boolean;
  round: string;
  pos: number;
};

/** Các nhãn kỷ lục của WCA. Ô không có kỷ lục trong bản export ghi chữ NULL nên phải so đúng nhãn. */
const RECORD_TAGS = new Set(["WR", "AfR", "AsR", "ER", "NAR", "OcR", "SAR", "NR"]);
/** Tăng số này khi cách tính giải đổi, để bản export đang lưu được nhập lại ngay. */
export const AWARDS_VERSION = 2;

type Leader = { value: number; personIds: Set<string> };
type Medals = [number, number, number];

/** Gom số liệu giải năm trong lúc đọc results.tsv; chỉ giữ người đang dẫn đầu và vài con số cho người Việt. */
export class AwardsCollector {
  private readonly fastest = new Map<string, Leader>();
  private readonly worldRecords = new Map<string, number>();
  private readonly competitions = new Map<string, Set<string>>();
  private readonly records = new Map<string, number>();
  private readonly medals = new Map<string, Medals>();
  /** Average 3x3 tốt nhất của người Việt: trước năm xét và trong năm xét. */
  private readonly before = new Map<string, number>();
  private readonly during = new Map<string, number>();

  /** `keep` chép chuỗi ra khỏi khối văn bản đang đọc, để giữ lại không kéo theo cả khối. */
  constructor(
    readonly year: number,
    private readonly keep: (value: string) => string
  ) {}

  add(row: AwardResultRow) {
    if (row.year > this.year) return;
    const threeByThreeAverage = row.vn && row.eventId === "333" && row.average > 0;
    if (row.year < this.year) {
      if (threeByThreeAverage) this.lower(this.before, row.personId, row.average);
      return;
    }
    this.lead("world", row.eventId, "single", row.best, row.personId);
    this.lead("world", row.eventId, "average", row.average, row.personId);
    const worldRecords = (row.singleTag === "WR" ? 1 : 0) + (row.averageTag === "WR" ? 1 : 0);
    if (worldRecords) this.count(this.worldRecords, row.personId, worldRecords);
    if (!row.vn) return;
    this.lead("vn", row.eventId, "single", row.best, row.personId);
    this.lead("vn", row.eventId, "average", row.average, row.personId);
    if (threeByThreeAverage) this.lower(this.during, row.personId, row.average);
    let attended = this.competitions.get(row.personId);
    if (!attended) this.competitions.set(this.keep(row.personId), (attended = new Set()));
    if (!attended.has(row.competitionId)) attended.add(this.keep(row.competitionId));
    // Kỷ lục quốc gia trở lên: phá kỷ lục châu lục hay thế giới cũng là phá kỷ lục Việt Nam.
    const records = (RECORD_TAGS.has(row.singleTag) ? 1 : 0) + (RECORD_TAGS.has(row.averageTag) ? 1 : 0);
    if (records) this.count(this.records, row.personId, records);
    if ((row.round === "f" || row.round === "c") && row.pos >= 1 && row.pos <= 3 && row.best > 0) {
      let medals = this.medals.get(row.personId);
      if (!medals) this.medals.set(this.keep(row.personId), (medals = [0, 0, 0]));
      medals[row.pos - 1] += 1;
    }
  }

  private lead(scope: "vn" | "world", eventId: string, type: ExportRankType, value: number, personId: string) {
    if (value <= 0) return;
    const key = `${scope}:${eventId}:${type}`;
    const current = this.fastest.get(key);
    if (!current || value < current.value) this.fastest.set(this.keep(key), { value, personIds: new Set([this.keep(personId)]) });
    else if (value === current.value && !current.personIds.has(personId)) current.personIds.add(this.keep(personId));
  }

  private count(target: Map<string, number>, personId: string, amount: number) {
    const current = target.get(personId);
    target.set(current === undefined ? this.keep(personId) : personId, (current ?? 0) + amount);
  }

  private lower(target: Map<string, number>, personId: string, value: number) {
    const current = target.get(personId);
    if (current === undefined) target.set(this.keep(personId), value);
    else if (value < current) target.set(personId, value);
  }

  finish(exportDate: string, person: (personId: string) => { name: string; countryIso2: string }): ExportAwards {
    const entry = (personId: string, value: number, medals?: Medals): ExportAwardEntry => ({ personId, ...person(personId), value, ...(medals ? { medals } : {}) });
    const byName = (left: ExportAwardEntry, right: ExportAwardEntry) => left.name.localeCompare(right.name);
    const entries = (personIds: Iterable<string>, value: number) => [...personIds].map(id => entry(id, value)).sort(byName).slice(0, TIE_LIMIT);
    /** Những người cùng đạt giá trị tốt nhất. */
    const top = (source: Iterable<[string, number]>, better: (left: number, right: number) => boolean) => {
      let best: number | null = null;
      let ids: string[] = [];
      for (const [id, value] of source) {
        if (best === null || better(value, best)) {
          best = value;
          ids = [id];
        } else if (value === best) ids.push(id);
      }
      return best === null ? [] : entries(ids, best);
    };
    const most = (left: number, right: number) => left > right;
    const least = (left: number, right: number) => left < right;
    const fastest = (scope: "vn" | "world"): ExportAwardFastest[] =>
      EXPORT_EVENT_IDS.flatMap(eventId => {
        const of = (type: ExportRankType) => {
          const leader = this.fastest.get(`${scope}:${eventId}:${type}`);
          return leader ? entries(leader.personIds, leader.value) : [];
        };
        const single = of("single");
        const average = of("average");
        return single.length || average.length ? [{ eventId, single, average }] : [];
      });

    const competitionCounts = [...this.competitions].map(([id, set]) => [id, set.size] as [string, number]);
    const improved = [...this.during].flatMap(([id, after]): [string, number][] => {
      const previous = this.before.get(id);
      if (!previous || previous >= IMPROVED_BASELINE_CENTISECONDS) return [];
      const value = Math.round(((previous - after) / previous) * 10_000);
      return value > 0 ? [[id, value]] : [];
    });
    // WCA ID bắt đầu bằng năm thi lần đầu.
    const rookies = [...this.during].filter(([id]) => id.startsWith(String(this.year)));
    const medals = [...this.medals].sort((l, r) => r[1][0] - l[1][0] || r[1][1] - l[1][1] || r[1][2] - l[1][2]);
    const topMedals = medals[0]?.[1];

    return {
      year: this.year,
      exportDate,
      vn: {
        fastest: fastest("vn"),
        competitions: top(competitionCounts, most),
        records: top(this.records, most),
        medals: topMedals
          ? medals
              .filter(([, value]) => value.every((count, index) => count === topMedals[index]))
              .map(([id, value]) => entry(id, value[0] + value[1] + value[2], value))
              .sort(byName)
              .slice(0, TIE_LIMIT)
          : [],
        improved: top(improved, most),
        rookie: top(rookies, least),
      },
      world: { fastest: fastest("world"), records: top(this.worldRecords, most) },
    };
  }
}
