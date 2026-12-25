import { describe, expect, it, vi } from "vitest";
import { strToU8, zipSync } from "fflate";
import { runWcaExportSync, type ExportJobDeps } from "./services/wcaExport/job";

const tsv = (...rows: string[][]) => strToU8(`${rows.map(row => row.join("\t")).join("\n")}\n`);
const zip = zipSync({
  "persons.tsv": tsv(["wca_id", "name", "country_id"], ["2015AAAA01", "An", "VN"]),
  "competitions.tsv": tsv(["id", "year", "month", "day"], ["C1", "2024", "1", "2"]),
  "ranks_single.tsv": tsv(["person_id", "event_id", "best", "world_rank", "country_rank"], ["2015AAAA01", "333", "700", "5", "1"]),
  "ranks_average.tsv": tsv(["person_id", "event_id", "best", "world_rank", "country_rank"], ["2015AAAA01", "333", "800", "6", "1"]),
  "results.tsv": tsv(
    ["competition_id", "event_id", "round_type_id", "pos", "best", "average", "person_id", "regional_single_record", "regional_average_record"],
    ["C1", "333", "f", "1", "700", "800", "2015AAAA01", "", ""]
  ),
});

function deps(overrides: Partial<ExportJobDeps> = {}): ExportJobDeps & { save: ReturnType<typeof vi.fn> } {
  const save = vi.fn(async () => undefined);
  return {
    fetchInfo: async () => ({ export_date: "2026-12-07T00:30:05Z", export_version: "v2.0.2", tsv_url: "https://example.test/x.zip" }),
    download: async function* () {
      yield zip;
    },
    readMeta: async () => null,
    save,
    now: () => 10 * 24 * 3_600_000,
    readAttempt: async () => null,
    recordAttempt: async () => undefined,
    ...overrides,
  } as ExportJobDeps & { save: ReturnType<typeof vi.fn> };
}

describe("runWcaExportSync", () => {
  it("imports when nothing is stored yet", async () => {
    const d = deps();
    await expect(runWcaExportSync(d)).resolves.toBe("imported");
    expect(d.save).toHaveBeenCalledOnce();
    expect([...(d.save.mock.calls[0]![0] as Map<string, unknown>).keys()]).toContain("rank:VN:333:single");
  });
  it("skips an export it already has and one imported less than two days ago", async () => {
    const same = deps({ readMeta: async () => ({ exportDate: "2026-12-07T00:30:05Z", formatVersion: "v2", ingestedAt: 0, scrambles: true, countryRanks: true, continentRanks: true, awards: true }) });
    await expect(runWcaExportSync(same)).resolves.toBe("skipped");
    const recent = deps({ readMeta: async () => ({ exportDate: "older", formatVersion: "v2", ingestedAt: 9 * 24 * 3_600_000, scrambles: true, countryRanks: true, continentRanks: true, awards: true }) });
    await expect(runWcaExportSync(recent)).resolves.toBe("skipped");
    expect(same.save).not.toHaveBeenCalled();
  });
  it("re-imports an export that was stored before scrambles were kept", async () => {
    const old = deps({ readMeta: async () => ({ exportDate: "2026-12-07T00:30:05Z", formatVersion: "v2", ingestedAt: 9 * 24 * 3_600_000 }) });
    await expect(runWcaExportSync(old)).resolves.toBe("imported");
  });
  it("re-imports an export that was stored before continental rankings were kept", async () => {
    const old = deps({ readMeta: async () => ({ exportDate: "2026-12-07T00:30:05Z", formatVersion: "v2", ingestedAt: 0, scrambles: true, countryRanks: true }) });
    await expect(runWcaExportSync(old)).resolves.toBe("imported");
  });
  it("re-imports at once data stored before the yearly awards, but waits out an attempt made since", async () => {
    const meta = async () => ({ exportDate: "2026-12-07T00:30:05Z", formatVersion: "v2", ingestedAt: 9 * 24 * 3_600_000, scrambles: true, countryRanks: true, continentRanks: true });
    const startedAt = 10 * 24 * 3_600_000 - 3_600_000;
    await expect(runWcaExportSync(deps({ readMeta: meta, readAttempt: async () => ({ startedAt }) }))).resolves.toBe("imported");
    await expect(runWcaExportSync(deps({ readMeta: meta, readAttempt: async () => ({ startedAt, awards: true }) }))).resolves.toBe("skipped");
  });
  it("keeps the old data when the download is broken", async () => {
    const d = deps({
      download: async function* () {
        yield strToU8("not a zip");
      },
    });
    await expect(runWcaExportSync(d)).rejects.toThrow();
    expect(d.save).not.toHaveBeenCalled();
  });
});

describe("WCA export import and memory", () => {
  it("stays off on a machine too small for the import", async () => {
    const { wcaExportMemoryIsEnough } = await import("./services/wcaExport/job");
    const mb = 1024 * 1024;
    expect(wcaExportMemoryIsEnough({}, 512 * mb)).toBe(false);
    expect(wcaExportMemoryIsEnough({}, 999_997_440)).toBe(true);
    expect(wcaExportMemoryIsEnough({ WCA_EXPORT_MIN_MEMORY_MB: "256" }, 512 * mb)).toBe(true);
    expect(wcaExportMemoryIsEnough({ WCA_EXPORT_MIN_MEMORY_MB: "abc" }, 512 * mb)).toBe(false);
  });
  it("does not retry at once an import that never finished", async () => {
    const d = deps({ readAttempt: async () => ({ startedAt: 10 * 24 * 3_600_000 - 3_600_000 }) });
    await expect(runWcaExportSync(d)).resolves.toBe("skipped");
    expect(d.save).not.toHaveBeenCalled();
  });
});
