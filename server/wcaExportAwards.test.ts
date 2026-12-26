import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { exportKeys, type ExportAwards } from "../shared/wcaExport";
import { yearStartsAt } from "../shared/awards";
import { ingestExportZip } from "./services/wcaExport/ingest";

const tsv = (...rows: string[][]) => strToU8(`${rows.map(row => row.join("\t")).join("\n")}\n`);
const result = (competition: string, event: string, round: string, pos: number, best: number, average: number, person: string, country: string, single = "NULL", averageTag = "NULL") =>
  [competition, event, round, String(pos), String(best), String(average), person, country, single, averageTag];

const zip = zipSync({
  "persons.tsv": tsv(
    ["wca_id", "name", "country_id"],
    ["2018AAAA01", "An", "VN"],
    ["2026BBBB01", "Binh", "VN"],
    ["2019CCCC01", "Chi", "VN"],
    ["2010DDDD01", "Max", "US"]
  ),
  "countries.tsv": tsv(["id", "name", "iso2"], ["VN", "Vietnam", "VN"], ["US", "United States", "US"]),
  "competitions.tsv": tsv(
    ["id", "year", "month", "day", "country_id"],
    ["Hanoi2025", "2025", "3", "1", "VN"],
    ["Hanoi2026", "2026", "3", "1", "VN"],
    ["Hue2026", "2026", "5", "1", "VN"]
  ),
  "ranks_single.tsv": tsv(["person_id", "event_id", "best", "world_rank", "country_rank"], ["2018AAAA01", "333", "500", "5", "1"]),
  "ranks_average.tsv": tsv(["person_id", "event_id", "best", "world_rank", "country_rank"], ["2018AAAA01", "333", "600", "6", "1"]),
  "results.tsv": tsv(
    ["competition_id", "event_id", "round_type_id", "pos", "best", "average", "person_id", "person_country_id", "regional_single_record", "regional_average_record"],
    result("Hanoi2025", "333", "f", 1, 400, 1000, "2018AAAA01", "VN", "NR"),
    result("Hanoi2025", "333", "1", 9, 900, 3500, "2019CCCC01", "VN"),
    result("Hanoi2026", "333", "f", 1, 500, 800, "2018AAAA01", "VN", "NR", "AsR"),
    result("Hue2026", "333", "f", 1, 700, 900, "2018AAAA01", "VN"),
    result("Hue2026", "333", "f", 2, 500, 950, "2026BBBB01", "VN"),
    result("Hue2026", "333", "1", 5, 800, 1200, "2019CCCC01", "VN"),
    result("Hue2026", "222", "f", 1, 90, -1, "2019CCCC01", "VN"),
    result("Hanoi2026", "333", "f", 1, 310, 420, "2010DDDD01", "US", "WR", "WR")
  ),
});

async function awards(): Promise<ExportAwards> {
  async function* chunks() {
    yield zip;
  }
  const snapshots = await ingestExportZip(chunks(), "2026-12-20T00:00:00Z", "v2", yearStartsAt(2026) + 1000);
  return snapshots.get(exportKeys.awards(2026)) as ExportAwards;
}

const ids = (entries: { personId: string; value: number }[]) => entries.map(entry => [entry.personId, entry.value]);

describe("yearly WCA awards from the export", () => {
  it("keeps the best of the year only, with ties", async () => {
    const data = await awards();
    const threes = data.vn.fastest.find(row => row.eventId === "333")!;
    // The faster 2025 single does not count.
    expect(ids(threes.single)).toEqual([["2018AAAA01", 500], ["2026BBBB01", 500]]);
    expect(ids(threes.average)).toEqual([["2018AAAA01", 800]]);
    expect(data.vn.fastest.find(row => row.eventId === "222")).toMatchObject({ average: [] });
    expect(ids(data.world.fastest.find(row => row.eventId === "333")!.single)).toEqual([["2010DDDD01", 310]]);
  });
  it("counts competitions, records and medals of Vietnamese cubers and world records", async () => {
    const data = await awards();
    expect(ids(data.vn.competitions)).toEqual([["2018AAAA01", 2]]);
    expect(ids(data.vn.records)).toEqual([["2018AAAA01", 2]]);
    expect(data.vn.medals).toMatchObject([{ personId: "2018AAAA01", value: 2, medals: [2, 0, 0] }]);
    expect(data.world.records).toMatchObject([{ personId: "2010DDDD01", name: "Max", countryIso2: "US", value: 2 }]);
  });
  it("ranks improvement against earlier years, skipping slow baselines, and finds the best rookie", async () => {
    const data = await awards();
    // Chi went from 35 s to 12 s, but a baseline over 30 s is not compared.
    expect(ids(data.vn.improved)).toEqual([["2018AAAA01", 2000]]);
    expect(ids(data.vn.rookie)).toEqual([["2026BBBB01", 950]]);
  });
});
