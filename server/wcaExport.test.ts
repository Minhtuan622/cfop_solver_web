import { zipSync, strToU8 } from "fflate";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { ExportIngest, ingestExportZip } from "./services/wcaExport/ingest";
import { TsvReader } from "./services/wcaExport/tsv";
import { exportKeys } from "../shared/wcaExport";

const tsv = (...rows: string[][]) => strToU8(`${rows.map(row => row.join("\t")).join("\n")}\n`);

function fixtureZip(overrides: Record<string, Uint8Array> = {}) {
  return zipSync({
    "WCA_export_persons.tsv": tsv(
      ["wca_id", "sub_id", "name", "country_id"],
      ["2015AAAA01", "1", "An Nguyen", "VN"],
      ["2015AAAA01", "2", "Old Name", "VN"],
      ["2016BBBB01", "1", "Bao Tran", "VN"],
      ["2010CCCC01", "1", "Max Park", "US"]
    ),
    "WCA_export_countries.tsv": tsv(["id", "name", "continent_id", "iso2"], ["VN", "Vietnam", "_Asia", "VN"]),
    "WCA_export_competitions.tsv": tsv(
      ["id", "year", "month", "day", "country_id"],
      ["Old2015", "2015", "5", "3", "United States"],
      ["New2024", "2024", "8", "20", "VN"]
    ),
    "WCA_export_scrambles.tsv": tsv(
      ["scramble_id", "competition_id", "event_id", "round_type_id", "group_id", "is_extra", "scramble_num", "scramble"],
      ["1", "New2024", "333", "f", "A", "0", "2", "R U R'"],
      ["2", "New2024", "333", "f", "A", "0", "1", "F2 D"],
      ["3", "New2024", "333", "f", "A", "1", "1", "L B"],
      ["4", "New2024", "333", "1", "B", "0", "1", "U2"],
      ["5", "New2024", "333", "1", "A", "0", "1", "D2"],
      ["6", "New2024", "minx", "1", "A", "0", "1", "R++ D--\\nU"],
      ["7", "New2024", "magic", "1", "A", "0", "1", "ignored"],
      ["8", "Old2015", "333", "f", "A", "0", "1", "not stored"]
    ),
    "WCA_export_ranks_single.tsv": tsv(
      ["person_id", "event_id", "best", "world_rank", "continent_rank", "country_rank"],
      ["2015AAAA01", "333", "650", "400", "80", "1"],
      ["2016BBBB01", "333", "800", "9000", "300", "2"],
      ["2010CCCC01", "333", "305", "1", "1", "1"],
      ["2010CCCC01", "fmc-unknown", "10", "1", "1", "1"]
    ),
    "WCA_export_ranks_average.tsv": tsv(
      ["person_id", "event_id", "best", "world_rank", "continent_rank", "country_rank"],
      ["2010CCCC01", "333", "463", "1", "1", "1"]
    ),
    "WCA_export_results.tsv": tsv(
      ["competition_id", "event_id", "round_type_id", "pos", "best", "average", "person_id", "person_country_id", "regional_single_record", "regional_average_record"],
      ["Old2015", "333", "f", "1", "900", "1000", "2010CCCC01", "US", "WR", "WR"],
      ["New2024", "333", "f", "1", "305", "463", "2010CCCC01", "US", "WR", "WR"],
      ["New2024", "333", "f", "2", "650", "800", "2015AAAA01", "VN", "NR", ""],
      ["New2024", "333", "f", "3", "800", "900", "2016BBBB01", "VN", "", ""],
      ["Old2015", "333", "1", "4", "700", "-1", "2015AAAA01", "VN", "NR", ""]
    ),
    ...overrides,
  });
}

async function* chunked(bytes: Uint8Array, size = 37) {
  for (let offset = 0; offset < bytes.length; offset += size) yield bytes.slice(offset, offset + size);
}

describe("TsvReader", () => {
  it("handles chunk boundaries inside a line and in a multi-byte character", () => {
    const rows: string[][] = [];
    let header: string[] = [];
    const reader = new TsvReader(h => (header = h), row => rows.push(row));
    const bytes = new TextEncoder().encode("A\tB\r\nẠn\t2\nx\ty");
    for (let i = 0; i < bytes.length; i += 2) reader.push(bytes.slice(i, i + 2), i + 2 >= bytes.length);
    expect(header).toEqual(["a", "b"]);
    expect(rows).toEqual([["Ạn", "2"], ["x", "y"]]);
  });
});

describe("ingestExportZip", () => {
  it("builds rankings, WR history and Vietnam stats from a streamed zip", async () => {
    const snapshots = await ingestExportZip(chunked(fixtureZip()), "2026-12-07T00:30:05Z", "v2.0.2", 123);
    expect(snapshots.get(exportKeys.meta)).toEqual({ exportDate: "2026-12-07T00:30:05Z", formatVersion: "v2.0.2", ingestedAt: 123, scrambles: true, countryRanks: true, continentRanks: true, awards: 2, packed: true });

    const world = snapshots.get(exportKeys.ranking("world", "333", "single")) as { entries: Array<{ name: string; rank: number; countryIso2: string }> };
    expect(world.entries.map(entry => entry.name)).toEqual(["Max Park"]);
    expect(world.entries[0]).toMatchObject({ rank: 1, countryIso2: "US" });

    const vn = snapshots.get(exportKeys.ranking("VN", "333", "single")) as { entries: Array<{ name: string; rank: number }> };
    expect(vn.entries.map(entry => [entry.rank, entry.name])).toEqual([[1, "An Nguyen"], [2, "Bao Tran"]]);
    const asia = snapshots.get(exportKeys.ranking("_Asia", "333", "single")) as { entries: Array<{ name: string; rank: number }> };
    expect(asia.entries.map(entry => [entry.rank, entry.name])).toEqual([[80, "An Nguyen"]]);
    const us = snapshots.get(exportKeys.ranking("US", "333", "single")) as { entries: Array<{ name: string; rank: number }> };
    expect(us.entries.map(entry => [entry.rank, entry.name])).toEqual([[1, "Max Park"]]);

    const wr = snapshots.get(exportKeys.wr("333", "single")) as { steps: Array<{ value: number; date: string; name: string }> };
    expect(wr.steps).toEqual([
      expect.objectContaining({ value: 900, date: "2015-05-03", name: "Max Park" }),
      expect.objectContaining({ value: 305, date: "2024-08-20" }),
    ]);

    const stats = snapshots.get(exportKeys.vnStats) as {
      mostCompetitions: Array<{ name: string; count: number }>;
      mostNationalRecords: Array<{ name: string; count: number }>;
      podiums: Array<{ name: string; silver: number; bronze: number }>;
      oldestNationalRecords: Array<{ value: number; date: string }>;
      biggestCompetitions: Array<{ competitionId: string; count: number }>;
    };
    expect(stats.mostCompetitions[0]).toEqual(expect.objectContaining({ name: "An Nguyen", count: 2 }));
    expect(stats.mostNationalRecords[0]).toEqual(expect.objectContaining({ name: "An Nguyen", count: 2 }));
    expect(stats.podiums.map(entry => [entry.name, entry.silver, entry.bronze])).toEqual([["An Nguyen", 1, 0], ["Bao Tran", 0, 1]]);
    expect(stats.oldestNationalRecords[0]).toMatchObject({ value: 650, date: "2024-08-20" });
    expect(stats.biggestCompetitions[0]).toMatchObject({ competitionId: "New2024", count: 2 });
  });

  it("keeps ordered scrambles for Vietnamese competitions only", async () => {
    const snapshots = await ingestExportZip(chunked(fixtureZip()), "d", "v", 1);
    expect(snapshots.get(exportKeys.meta)).toMatchObject({ scrambles: true });
    expect(snapshots.has(exportKeys.scrambles("Old2015"))).toBe(false);
    const stored = snapshots.get(exportKeys.scrambles("New2024")) as { events: Array<{ eventId: string; rounds: Array<{ roundTypeId: string; groups: Array<{ id: string; scrambles: string[]; extras: string[] }> }> }> };
    expect(stored.events.map(event => event.eventId)).toEqual(["333", "minx"]);
    const rounds = stored.events[0]!.rounds;
    expect(rounds.map(round => round.roundTypeId)).toEqual(["1", "f"]);
    expect(rounds[0]!.groups.map(group => group.id)).toEqual(["A", "B"]);
    expect(rounds[1]!.groups[0]).toEqual({ id: "A", scrambles: ["F2 D", "R U R'"], extras: ["L B"] });
    expect(stored.events[1]!.rounds[0]!.groups[0]!.scrambles).toEqual(["R++ D-- U"]);
  });

  it("fails loudly when a column or a file is missing instead of publishing empty data", async () => {
    const renamed = fixtureZip({ "WCA_export_ranks_single.tsv": tsv(["person", "event_id", "best"], ["a", "333", "1"]) });
    await expect(ingestExportZip(chunked(renamed), "d", "v", 1)).rejects.toThrow(/missing column/);
    const { "WCA_export_results.tsv": _omit, ...rest } = {
      "WCA_export_persons.tsv": tsv(["wca_id", "name", "country_id"], ["x", "y", "VN"]),
    } as Record<string, Uint8Array>;
    await expect(ingestExportZip(chunked(zipSync(rest)), "d", "v", 1)).rejects.toThrow(/missing/);
  });
});

describe("WCA export import keeps only small copies", () => {
  it("does not hold the file's text through the values it stores", async () => {
    setFlagsFromString("--expose-gc");
    const gc = runInNewContext("gc") as () => void;
    const header = "competition_id\tevent_id\tround_type_id\tpos\tbest\taverage\tperson_id\tperson_country_id\tregional_single_record\tregional_average_record\tfiller";
    const filler = "x".repeat(1000);
    const ingest = new ExportIngest();
    const reader = ingest.fileReader("results.tsv")!;
    const encoder = new TextEncoder();
    reader.push(encoder.encode(`${header}\n`));
    gc();
    const before = process.memoryUsage().heapUsed;
    // 400 blocks of ~64 KB, each with one row whose competition id is stored.
    for (let block = 0; block < 400; block += 1) {
      const rows = [`LongCompetitionName${block}\t333\tf\t1\t700\t800\t2015AAAA01\tVN\t\t\t`];
      for (let i = 0; i < 64; i += 1) rows.push(`Other\t333\t1\t9\t900\t950\t2015BBBB02\tUS\t\t\t${filler}`);
      reader.push(encoder.encode(`${rows.join("\n")}\n`));
    }
    gc();
    // Without copies all ~26 MB of blocks stay reachable.
    expect(process.memoryUsage().heapUsed - before).toBeLessThan(8 * 1024 * 1024);
    expect(ingest.hasResults).toBe(true);
  });
});
