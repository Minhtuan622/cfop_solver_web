import { Unzip, UnzipInflate } from "fflate";
import {
  EXPORT_EVENT_IDS,
  exportKeys,
  type ExportCompetitionScrambles,
  type ExportCountEntry,
  type ExportMeta,
  type ExportPodiumEntry,
  type ExportRankEntry,
  type ExportRankType,
  type ExportStandingNr,
  type ExportVnStats,
  type ExportWrStep,
} from "../../../shared/wcaExport";
import { currentAwardYear } from "../../../shared/awards";
import { AWARDS_VERSION, AwardsCollector } from "./awards";
import { TsvReader, findColumn, requireColumns } from "./tsv";

const EVENTS = new Set<string>(EXPORT_EVENT_IDS);
const WORLD_TOP = 100;
const COUNTRY_TOP = 300;
const CONTINENT_TOP = 100;
const STATS_TOP = 10;
const ROUND_ORDER = ["0", "d", "1", "e", "2", "g", "3", "b", "c", "f"];
/** Countries whose competitions keep their scrambles. The whole table is too large to store, so it is limited to what the site's users look at. */
const SCRAMBLE_COUNTRIES = (process.env.WCA_SCRAMBLES_COUNTRIES ?? "VN").split(",").map(value => value.trim()).filter(Boolean);
const keepsScrambles = (country: string) => SCRAMBLE_COUNTRIES.some(code => (code === "VN" ? isVnCountry(country) : code === country));
const naturalCompare = (left: string, right: string) => left.localeCompare(right, "en", { numeric: true });

type Person = { name: string; country: string };
type RankRow = { personId: string; eventId: string; type: ExportRankType; best: number; worldRank: number; continentRank: number; countryRank: number };
type ScrambleRow = { eventId: string; roundTypeId: string; groupId: string; extra: boolean; num: number; scramble: string };
type TaggedRow = { eventId: string; type: ExportRankType; value: number; personId: string; competitionId: string };

const isVnCountry = (value: string) => value === "VN" || value === "Vietnam";
const toInt = (value: string | undefined) => {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? parsed : 0;
};

/** Reads a WCA results export (the TSV zip) once, without unpacking it to disk, and returns the snapshots the site serves. */
export class ExportIngest {
  private readonly persons = new Map<string, Person>();
  private readonly countryIso2 = new Map<string, string>();
  /** Country id or name → WCA continent id ("_Asia"). */
  private readonly countryContinent = new Map<string, string>();
  private readonly competitionDate = new Map<string, string>();
  private readonly ranks: RankRow[] = [];
  private readonly worldRecords: TaggedRow[] = [];
  private readonly nationalRecords: TaggedRow[] = [];
  private readonly vnCompetitions = new Map<string, Set<string>>();
  private readonly vnNrCount = new Map<string, number>();
  private readonly vnPodiums = new Map<string, [number, number, number]>();
  private readonly vnPerCompetition = new Map<string, Set<string>>();
  private readonly scrambleCompetitions = new Set<string>();
  private readonly scrambleRows = new Map<string, ScrambleRow[]>();
  private filesSeen = new Set<string>();
  private resultsSeen = false;
  private readonly kept = new Map<string, string>();
  private readonly awards: AwardsCollector;

  constructor(awardYear: number = currentAwardYear()) {
    this.awards = new AwardsCollector(awardYear, value => this.keep(value));
  }

  /**
   * A standalone copy of a value that outlives its row. A column of 13 characters or more is a V8 slice that keeps the
   * whole decoded block of the file alive, so storing it as is held most of results.tsv in memory.
   */
  private keep(value: string | undefined) {
    if (!value) return "";
    let copy = this.kept.get(value);
    if (copy === undefined) {
      copy = Buffer.from(value, "utf8").toString("utf8");
      this.kept.set(copy, copy);
    }
    return copy;
  }

  /** Feeds one file of the export; `name` is the entry name inside the zip. */
  fileReader(name: string): TsvReader | null {
    const base = name.toLowerCase().split("/").pop() ?? "";
    const kind = ["persons", "countries", "competitions", "ranks_single", "ranks_average", "results", "scrambles"].find(key => base.endsWith(`${key}.tsv`));
    if (!kind) return null;
    this.filesSeen.add(kind);
    let handler: (row: string[]) => void = () => undefined;
    return new TsvReader(
      header => {
        handler = this.handlerFor(kind, header);
      },
      row => handler(row)
    );
  }

  private handlerFor(kind: string, header: string[]): (row: string[]) => void {
    if (kind === "persons") {
      const c = requireColumns(kind, header, { id: ["wca_id", "id"], name: ["name"], country: ["country_id", "country_iso2"] });
      const sub = findColumn(header, "sub_id");
      return row => {
        if (sub >= 0 && row[sub] !== "1") return;
        const id = row[c.id];
        if (id) this.persons.set(this.keep(id), { name: this.keep(row[c.name]), country: this.keep(row[c.country]) });
      };
    }
    if (kind === "countries") {
      const c = requireColumns(kind, header, { id: ["id"], name: ["name"], iso2: ["iso2"] });
      const continentColumn = findColumn(header, "continent_id");
      return row => {
        const continent = continentColumn >= 0 ? this.keep(row[continentColumn]) : "";
        const countryId = this.keep(row[c.id]);
        const countryName = this.keep(row[c.name]);
        if (continent.startsWith("_")) {
          this.countryContinent.set(countryId, continent);
          this.countryContinent.set(countryName, continent);
        }
        const iso2 = this.keep(row[c.iso2]);
        if (iso2) {
          this.countryIso2.set(countryId, iso2);
          this.countryIso2.set(countryName, iso2);
        }
      };
    }
    if (kind === "competitions") {
      const c = requireColumns(kind, header, { id: ["id"], year: ["year"], month: ["month"], day: ["day"] });
      const countryColumn = findColumn(header, "country_id", "country_iso2");
      return row => {
        const id = this.keep(row[c.id]);
        if (id && countryColumn >= 0 && keepsScrambles(row[countryColumn] ?? "")) this.scrambleCompetitions.add(id);
        if (id) this.competitionDate.set(id, `${String(row[c.year]).padStart(4, "0")}-${String(row[c.month]).padStart(2, "0")}-${String(row[c.day]).padStart(2, "0")}`);
      };
    }
    if (kind === "ranks_single" || kind === "ranks_average") {
      const type: ExportRankType = kind === "ranks_single" ? "single" : "average";
      const c = requireColumns(kind, header, { person: ["person_id"], event: ["event_id"], best: ["best"], world: ["world_rank"], country: ["country_rank"] });
      const continentColumn = findColumn(header, "continent_rank");
      return row => {
        const eventId = row[c.event] ?? "";
        if (!EVENTS.has(eventId)) return;
        const worldRank = toInt(row[c.world]);
        const continentRank = continentColumn >= 0 ? toInt(row[continentColumn]) : 0;
        const countryRank = toInt(row[c.country]);
        const best = toInt(row[c.best]);
        const inContinentTop = continentRank >= 1 && continentRank <= CONTINENT_TOP;
        if (best <= 0 || (worldRank > WORLD_TOP && countryRank > COUNTRY_TOP && !inContinentTop)) return;
        this.ranks.push({ personId: this.keep(row[c.person]), eventId: this.keep(eventId), type, best, worldRank, continentRank, countryRank });
      };
    }
    if (kind === "scrambles") {
      const c = requireColumns(kind, header, {
        competition: ["competition_id"],
        event: ["event_id"],
        round: ["round_type_id"],
        group: ["group_id"],
        extra: ["is_extra"],
        num: ["scramble_num"],
        scramble: ["scramble"],
      });
      return row => {
        if (row.length < header.length) return;
        const competitionId = row[c.competition] ?? "";
        const eventId = row[c.event] ?? "";
        if (!this.scrambleCompetitions.has(competitionId) || !EVENTS.has(eventId)) return;
        const scramble = (row[c.scramble] ?? "").replace(/\\n/g, " ").replace(/\s+/g, " ").trim();
        if (!scramble) return;
        const rows = this.scrambleRows.get(competitionId) ?? [];
        rows.push({ eventId: this.keep(eventId), roundTypeId: this.keep(row[c.round]), groupId: this.keep(row[c.group]), extra: row[c.extra] === "1" || row[c.extra] === "true", num: toInt(row[c.num]), scramble: Buffer.from(scramble, "utf8").toString("utf8") });
        this.scrambleRows.set(this.keep(competitionId), rows);
      };
    }
    this.resultsSeen = true;
    const c = requireColumns("results", header, {
      competition: ["competition_id"],
      event: ["event_id"],
      round: ["round_type_id"],
      pos: ["pos"],
      best: ["best"],
      average: ["average"],
      person: ["person_id"],
      single: ["regional_single_record"],
      averageRecord: ["regional_average_record"],
    });
    const countryColumn = findColumn(header, "person_country_id", "country_id", "person_country_iso2");
    return row => {
      if (!EVENTS.has(row[c.event] ?? "")) return;
      const singleTag = row[c.single] ?? "";
      const averageTag = row[c.averageRecord] ?? "";
      const holdsRecord = singleTag === "WR" || averageTag === "WR";
      const vn = countryColumn >= 0 ? isVnCountry(row[countryColumn] ?? "") : isVnCountry(this.persons.get(row[c.person] ?? "")?.country ?? "");
      const competition = row[c.competition] ?? "";
      this.awards.add({
        eventId: row[c.event] ?? "",
        personId: row[c.person] ?? "",
        competitionId: competition,
        // Mã giải WCA kết thúc bằng năm tổ chức, dùng khi competitions.tsv chưa đọc tới.
        year: toInt(this.competitionDate.get(competition)?.slice(0, 4) ?? competition.slice(-4)),
        best: toInt(row[c.best]),
        average: toInt(row[c.average]),
        singleTag,
        averageTag,
        vn,
        round: row[c.round] ?? "",
        pos: toInt(row[c.pos]),
      });
      // Only rows that are stored get copies; the other millions are dropped here.
      if (!vn && !holdsRecord) return;
      const eventId = this.keep(row[c.event]);
      const personId = this.keep(row[c.person]);
      const competitionId = this.keep(row[c.competition]);
      if (singleTag === "WR") this.worldRecords.push({ eventId, type: "single", value: toInt(row[c.best]), personId, competitionId });
      if (averageTag === "WR") this.worldRecords.push({ eventId, type: "average", value: toInt(row[c.average]), personId, competitionId });
      if (!vn) return;
      let comps = this.vnCompetitions.get(personId);
      if (!comps) this.vnCompetitions.set(personId, (comps = new Set()));
      comps.add(competitionId);
      let attendees = this.vnPerCompetition.get(competitionId);
      if (!attendees) this.vnPerCompetition.set(competitionId, (attendees = new Set()));
      attendees.add(personId);
      if (singleTag === "NR") this.nationalRecords.push({ eventId, type: "single", value: toInt(row[c.best]), personId, competitionId });
      if (averageTag === "NR") this.nationalRecords.push({ eventId, type: "average", value: toInt(row[c.average]), personId, competitionId });
      const nrs = (singleTag === "NR" ? 1 : 0) + (averageTag === "NR" ? 1 : 0);
      if (nrs > 0) this.vnNrCount.set(personId, (this.vnNrCount.get(personId) ?? 0) + nrs);
      const round = row[c.round];
      const pos = toInt(row[c.pos]);
      if ((round === "f" || round === "c") && pos >= 1 && pos <= 3 && toInt(row[c.best]) > 0) {
        const podium = this.vnPodiums.get(personId) ?? [0, 0, 0];
        podium[pos - 1] += 1;
        this.vnPodiums.set(personId, podium);
      }
    };
  }

  private iso2(country: string) {
    return country.length === 2 ? country.toUpperCase() : (this.countryIso2.get(country) ?? "");
  }

  private nameOf(personId: string) {
    return this.persons.get(personId)?.name ?? personId;
  }

  private dateOf(competitionId: string) {
    return this.competitionDate.get(competitionId) ?? "";
  }

  /** Throws when a file we cannot do without never appeared, so a half-read export never overwrites good data. */
  finish(exportDate: string, formatVersion: string, now: number): Map<string, unknown> {
    for (const needed of ["persons", "ranks_single", "ranks_average", "results", "competitions"])
      if (!this.filesSeen.has(needed)) throw new Error(`WCA export is missing ${needed}.tsv`);
    const snapshots = new Map<string, unknown>();
    const meta: ExportMeta = { exportDate, formatVersion, ingestedAt: now, scrambles: true, countryRanks: true, continentRanks: true, awards: AWARDS_VERSION, packed: true };
    snapshots.set(exportKeys.meta, meta);

    for (const type of ["single", "average"] as const) {
      for (const eventId of EXPORT_EVENT_IDS) {
        const rows = this.ranks.filter(row => row.eventId === eventId && row.type === type);
        const toEntry = (row: RankRow, rank: number): ExportRankEntry => {
          const person = this.persons.get(row.personId);
          return { rank, personId: row.personId, name: person?.name ?? row.personId, countryIso2: this.iso2(person?.country ?? ""), best: row.best };
        };
        const world = rows.filter(row => row.worldRank >= 1 && row.worldRank <= WORLD_TOP).sort((l, r) => l.worldRank - r.worldRank || l.best - r.best);
        snapshots.set(exportKeys.ranking("world", eventId, type), { entries: world.map(row => toEntry(row, row.worldRank)) });
        const byContinent = new Map<string, RankRow[]>();
        for (const row of rows) {
          if (row.continentRank < 1 || row.continentRank > CONTINENT_TOP) continue;
          const continent = this.countryContinent.get(this.persons.get(row.personId)?.country ?? "");
          if (!continent) continue;
          const list = byContinent.get(continent) ?? [];
          list.push(row);
          byContinent.set(continent, list);
        }
        for (const [continent, list] of byContinent) {
          list.sort((l, r) => l.continentRank - r.continentRank || l.best - r.best);
          snapshots.set(exportKeys.ranking(continent, eventId, type), { entries: list.map(row => toEntry(row, row.continentRank)) });
        }
        const byCountry = new Map<string, RankRow[]>();
        for (const row of rows) {
          if (row.countryRank < 1 || row.countryRank > COUNTRY_TOP) continue;
          const country = this.persons.get(row.personId)?.country ?? "";
          const iso2 = isVnCountry(country) ? "VN" : this.iso2(country);
          if (!/^[A-Z]{2}$/.test(iso2)) continue;
          const list = byCountry.get(iso2) ?? [];
          list.push(row);
          byCountry.set(iso2, list);
        }
        for (const [iso2, list] of byCountry) {
          list.sort((l, r) => l.countryRank - r.countryRank || l.best - r.best);
          snapshots.set(exportKeys.ranking(iso2, eventId, type), { entries: list.map(row => toEntry(row, row.countryRank)) });
        }
        if (!byCountry.has("VN")) snapshots.set(exportKeys.ranking("VN", eventId, type), { entries: [] });
      }
    }

    for (const type of ["single", "average"] as const) {
      for (const eventId of EXPORT_EVENT_IDS) {
        const tagged = this.worldRecords
          .filter(row => row.eventId === eventId && row.type === type && row.value > 0)
          .map(row => ({ ...row, date: this.dateOf(row.competitionId) }))
          .sort((l, r) => l.date.localeCompare(r.date) || r.value - l.value);
        const steps: ExportWrStep[] = [];
        let best = Number.POSITIVE_INFINITY;
        for (const row of tagged) {
          if (row.value >= best) continue;
          best = row.value;
          steps.push({ value: row.value, personId: row.personId, name: this.nameOf(row.personId), competitionId: row.competitionId, date: row.date });
        }
        snapshots.set(exportKeys.wr(eventId, type), { steps });
      }
    }

    snapshots.set(exportKeys.vnStats, this.buildVnStats());
    snapshots.set(
      exportKeys.awards(this.awards.year),
      this.awards.finish(exportDate, personId => {
        const person = this.persons.get(personId);
        return { name: person?.name ?? personId, countryIso2: this.iso2(person?.country ?? "") };
      })
    );
    for (const [competitionId, rows] of this.scrambleRows) snapshots.set(exportKeys.scrambles(competitionId), this.buildScrambles(rows));
    return snapshots;
  }

  private buildScrambles(rows: ScrambleRow[]): ExportCompetitionScrambles {
    const roundIndex = (roundTypeId: string) => {
      const index = ROUND_ORDER.indexOf(roundTypeId);
      return index < 0 ? ROUND_ORDER.length : index;
    };
    const events = EXPORT_EVENT_IDS.flatMap(eventId => {
      const ofEvent = rows.filter(row => row.eventId === eventId);
      if (ofEvent.length === 0) return [];
      const roundTypes = [...new Set(ofEvent.map(row => row.roundTypeId))].sort((l, r) => roundIndex(l) - roundIndex(r));
      const rounds = roundTypes.map(roundTypeId => {
        const ofRound = ofEvent.filter(row => row.roundTypeId === roundTypeId);
        const groupIds = [...new Set(ofRound.map(row => row.groupId))].sort(naturalCompare);
        const groups = groupIds.map(id => {
          const ofGroup = ofRound.filter(row => row.groupId === id).sort((l, r) => l.num - r.num);
          return { id, scrambles: ofGroup.filter(row => !row.extra).map(row => row.scramble), extras: ofGroup.filter(row => row.extra).map(row => row.scramble) };
        });
        return { roundTypeId, groups };
      });
      return [{ eventId, rounds }];
    });
    return { events };
  }

  private topCounts(source: Map<string, number>): ExportCountEntry[] {
    return [...source.entries()]
      .sort((l, r) => r[1] - l[1] || l[0].localeCompare(r[0]))
      .slice(0, STATS_TOP)
      .map(([personId, count]) => ({ personId, name: this.nameOf(personId), count }));
  }

  private buildVnStats(): ExportVnStats {
    const podiums: ExportPodiumEntry[] = [...this.vnPodiums.entries()]
      .sort((l, r) => r[1][0] - l[1][0] || r[1][1] - l[1][1] || r[1][2] - l[1][2] || l[0].localeCompare(r[0]))
      .slice(0, STATS_TOP)
      .map(([personId, [gold, silver, bronze]]) => ({ personId, name: this.nameOf(personId), gold, silver, bronze }));

    const current = new Map<string, TaggedRow & { date: string }>();
    for (const row of this.nationalRecords) {
      if (row.value <= 0) continue;
      const key = `${row.eventId}:${row.type}`;
      const date = this.dateOf(row.competitionId);
      const held = current.get(key);
      if (!held || row.value < held.value || (row.value === held.value && date < held.date)) current.set(key, { ...row, date });
    }
    const oldest: ExportStandingNr[] = [...current.values()]
      .filter(row => row.date)
      .sort((l, r) => l.date.localeCompare(r.date))
      .slice(0, STATS_TOP)
      .map(row => ({ eventId: row.eventId, type: row.type, value: row.value, personId: row.personId, name: this.nameOf(row.personId), competitionId: row.competitionId, date: row.date }));

    const biggest = [...this.vnPerCompetition.entries()]
      .map(([competitionId, people]) => ({ competitionId, date: this.dateOf(competitionId), count: people.size }))
      .sort((l, r) => r.count - l.count || l.competitionId.localeCompare(r.competitionId))
      .slice(0, STATS_TOP);

    return {
      mostCompetitions: this.topCounts(new Map([...this.vnCompetitions].map(([id, comps]) => [id, comps.size]))),
      mostNationalRecords: this.topCounts(this.vnNrCount),
      podiums,
      oldestNationalRecords: oldest,
      biggestCompetitions: biggest,
    };
  }

  get hasResults() {
    return this.resultsSeen;
  }
}

/** Streams a zip (as chunks) through the ingest. Memory stays flat: only the compact aggregates are kept. */
export async function ingestExportZip(chunks: AsyncIterable<Uint8Array>, exportDate: string, formatVersion: string, now: number) {
  const ingest = new ExportIngest(currentAwardYear(now));
  let failure: unknown = null;
  const unzip = new Unzip(file => {
    const reader = ingest.fileReader(file.name);
    if (!reader) return;
    file.ondata = (error, data, final) => {
      if (error || failure) {
        failure ??= error;
        return;
      }
      try {
        reader.push(data, final);
      } catch (cause) {
        failure = cause;
      }
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  for await (const chunk of chunks) {
    unzip.push(chunk, false);
    if (failure) throw failure;
  }
  unzip.push(new Uint8Array(0), true);
  if (failure) throw failure;
  return ingest.finish(exportDate, formatVersion, now);
}
