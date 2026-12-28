import { beforeEach, describe, expect, it } from "vitest";
import {
  deleteSolveHistory,
  deleteSolveHistoryMany,
  addSolveHistory,
  formatSolveTime,
  fmcValueLabel,
  exportSolveHistory,
  importSolveHistory,
  readSolveHistory,
  readStoredSolveHistory,
  restoreSolveHistory,
  setSolvePenalties,
  updateSolveHistory,
} from "./solveHistory";

const KEY = "cfop-solve-history-v1";
const solvedScramble = "R U R' U'";

beforeEach(() => {
  window.localStorage.clear();
});

const validEntry = (overrides: Record<string, unknown> = {}) => ({
  id: "entry-1",
  createdAt: 1_700_000_000_000,
  elapsedMs: 12_340,
  inspectionMs: 1_000,
  input: solvedScramble,
  inputKind: "scramble",
  moves: 20,
  penalty: "none",
  solution: "F' U R",
  note: "a note",
  tags: ["one"],
  phaseSplits: [],
  eventId: "333",
  ...overrides,
});

describe("solveHistory: normalization on read", () => {
  it("keeps garbage entries as valid fallback entries instead of crashing", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify(["nope", 42, null, [], {}, { elapsedMs: "5" }]),
    );
    const entries = readSolveHistory();
    expect(entries).toHaveLength(2);
    for (const entry of entries) {
      expect(entry.id).toBeTruthy();
      expect(entry.createdAt).toBeGreaterThan(0);
      expect(entry.elapsedMs).toBe(0);
      expect(entry.penalty).toBe("none");
    }
  });

  it("an array-valued entry is skipped instead of throwing", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify([validEntry(), [1, 2, 3]]),
    );
    const entries = readSolveHistory();
    expect(entries).toHaveLength(1);
    expect(entries[0].id).toBe("entry-1");
  });

  it("keeps a valid id and replaces an empty one", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify([validEntry(), validEntry({ id: "" })]),
    );
    const entries = readSolveHistory();
    expect(entries.map(entry => entry.id)).toEqual(["entry-1", expect.any(String)]);
    expect(entries[1].id).not.toBe("");
  });

  it("only keeps +2 and DNF as penalties, everything else becomes none", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify([
        validEntry({ penalty: "+2" }),
        validEntry({ penalty: "DNF" }),
        validEntry({ penalty: "dnf" }),
        validEntry({ penalty: "???" }),
      ]),
    );
    expect(readSolveHistory().map(entry => entry.penalty)).toEqual([
      "+2",
      "DNF",
      "none",
      "none",
    ]);
  });

  it("trims and dedupes tags, caps the list at 12", () => {
    const tags = [" a ", "a", "b", "", 5, null, ...Array.from({ length: 15 }, (_, i) => `tag${i}`)];
    window.localStorage.setItem(KEY, JSON.stringify([validEntry({ tags })]));
    const [entry] = readSolveHistory();
    expect(entry.tags[0]).toBe("a");
    expect(entry.tags.filter(tag => tag === "a")).toHaveLength(1);
    expect(entry.tags.length).toBeLessThanOrEqual(12);
  });

  it("truncates notes to 500 characters", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify([validEntry({ note: "x".repeat(600) })]),
    );
    expect(readSolveHistory()[0].note).toHaveLength(500);
  });

  it("normalises phase splits: monotonic, one per phase, only known phases", () => {
    const entry = validEntry({
      phaseSplits: [
        { phase: "Cross", markedAtMs: 10_000, elapsedMs: 10_000 },
        { phase: "F2L", markedAtMs: 5_000, elapsedMs: 5_000 },
        { phase: "ZZZ", markedAtMs: 20_000, elapsedMs: 20_000 },
        { phase: "F2L", markedAtMs: 20_000, elapsedMs: 20_000 },
        { phase: "OLL", markedAtMs: 20_000, elapsedMs: 22_000 },
        { phase: "PLL", markedAtMs: 30_000, elapsedMs: 32_000 },
        { phase: "PLL", markedAtMs: 35_000, elapsedMs: 35_000 },
      ],
    });
    window.localStorage.setItem(KEY, JSON.stringify([entry]));
    const splits = readSolveHistory()[0].phaseSplits;
    expect(splits.map(split => split.phase)).toEqual(["Cross", "F2L", "OLL", "PLL"]);
    expect(splits.map(split => split.markedAtMs)).toEqual([10_000, 20_000, 20_000, 30_000]);
  });

  it("keeps a valid multiBlind result and drops an inconsistent one", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify([
        validEntry({ multiBlind: { attempted: 3, solved: 2 }, multiBlindScrambles: ["a b c"] }),
        validEntry({ multiBlind: { attempted: 1, solved: 1 } }),
        validEntry({ multiBlind: { attempted: 3, solved: 4 } }),
      ]),
    );
    const entries = readSolveHistory();
    expect(entries[0].multiBlind).toEqual({ attempted: 3, solved: 2 });
    expect(entries[0].multiBlindScrambles).toEqual(["a b c"]);
    expect(entries[1].multiBlind).toBeUndefined();
    expect(entries[2].multiBlind).toBeUndefined();
  });

  it("keeps valid event ids and maps everything else to 333", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify([
        validEntry({ eventId: "sq1" }),
        validEntry({ eventId: "nonsense" }),
        validEntry({ eventId: undefined }),
      ]),
    );
    expect(readSolveHistory().map(entry => entry.eventId)).toEqual([
      "sq1",
      "333",
      "333",
    ]);
  });

  it("drops tombstoned entries from reads", () => {
    const live = validEntry({ id: "live" });
    const deleted = validEntry({ id: "deleted", deletedAt: 1_700_000_000_000 });
    window.localStorage.setItem(KEY, JSON.stringify([live, deleted]));
    const entries = readSolveHistory();
    expect(entries).toHaveLength(1);
    expect(entries[0].id).toBe("live");
  });

  it("xoá trả về danh sách còn lại (không kèm lượt vừa xoá) và vẫn ghi tombstone", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify([validEntry({ id: "a" }), validEntry({ id: "b" }), validEntry({ id: "c" }), validEntry({ id: "d" })]),
    );
    const stored = () => JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as { id: string; deletedAt?: number }[];

    expect(deleteSolveHistory("b").map(entry => entry.id)).toEqual(["a", "c", "d"]);
    expect(stored().find(entry => entry.id === "b")?.deletedAt).toBeGreaterThan(0);

    expect(deleteSolveHistoryMany(["a", "d"]).map(entry => entry.id)).toEqual(["c"]);
    expect(stored().filter(entry => entry.deletedAt).map(entry => entry.id)).toEqual(expect.arrayContaining(["a", "d"]));
    expect(readSolveHistory().map(entry => entry.id)).toEqual(["c"]);
  });

  it("hoàn tác xoá thêm lại lượt với id mới, đúng giờ giải, và vẫn giữ vết xoá cũ", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify([validEntry({ id: "a", createdAt: 3 }), validEntry({ id: "b", createdAt: 2 }), validEntry({ id: "c", createdAt: 1 })]),
    );
    const removed = readSolveHistory().filter(entry => entry.id === "b");
    deleteSolveHistory("b");
    let fired = 0;
    const onRestored = () => { fired += 1; };
    window.addEventListener("cfop-solve-history-restored", onRestored);
    const restored = restoreSolveHistory(removed);
    window.removeEventListener("cfop-solve-history-restored", onRestored);
    expect(fired).toBe(1);
    expect(restored).toHaveLength(3);
    expect(restored[1].createdAt).toBe(2);
    expect(restored[1].id).not.toBe("b");
    expect(restored[1].deletedAt).toBeUndefined();
    const stored = JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as { id: string; deletedAt?: number }[];
    expect(stored.find(entry => entry.id === "b")?.deletedAt).toBeGreaterThan(0);
  });

  it("giữ tombstone qua các lần ghi sau và giới hạn số tombstone", () => {
    window.localStorage.setItem(KEY, JSON.stringify([validEntry({ id: "a" }), validEntry({ id: "b" })]));
    const stored = () => JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as { id: string; deletedAt?: number }[];
    deleteSolveHistory("b");
    addSolveHistory({ eventId: "333", input: "R U", inputKind: "scramble", elapsedMs: 9000, inspectionMs: 0, moves: 0 });
    deleteSolveHistory("a");
    expect(stored().filter(entry => entry.deletedAt).map(entry => entry.id).sort()).toEqual(["a", "b"]);
    expect(readSolveHistory()).toHaveLength(1);

    const many = Array.from({ length: 10_030 }, (_, index) => validEntry({ id: `t${index}`, deletedAt: 1_700_000_000_000 + index }));
    window.localStorage.setItem(KEY, JSON.stringify([validEntry({ id: "live" }), ...many]));
    deleteSolveHistory("live");
    const tombstones = stored().filter(entry => entry.deletedAt);
    expect(tombstones).toHaveLength(10_000);
    expect(tombstones[0].id).toBe("live");
  });
});

describe("solveHistory: formatSolveTime", () => {
  it("cắt tới phần trăm giây, không lệch do sai số dấu phẩy động", () => {
    expect(formatSolveTime(9_870)).toBe("00:09.87");
    expect(formatSolveTime(12_340)).toBe("00:12.34");
    expect(formatSolveTime(12_349)).toBe("00:12.34");
    expect(formatSolveTime(1_204.199999)).toBe("00:01.20");
    expect(formatSolveTime(0)).toBe("00:00.00");
    expect(formatSolveTime(61_005)).toBe("01:01.00");
    expect(formatSolveTime(3_600_000)).toBe("60:00.00");
  });
});

describe("solveHistory: import/export", () => {
  it("rejects a backup that is not a list of entries", () => {
    expect(() => importSolveHistory({ foo: "bar" })).toThrow("Invalid backup");
    expect(() => importSolveHistory(null)).toThrow("Invalid backup");
  });

  it("accepts a bare list of entries or an envelope with an entries array", () => {
    const raw = [validEntry({ id: "one" }), validEntry({ id: "two" })];
    expect(importSolveHistory(raw).map(entry => entry.id)).toEqual(["one", "two"]);
    expect(importSolveHistory({ entries: raw }).map(entry => entry.id)).toEqual([
      "one",
      "two",
    ]);
  });

  it("exports only live entries (tombstones are not part of backups)", () => {
    const live = validEntry({ id: "live" });
    const deleted = validEntry({ id: "deleted", deletedAt: 1_700_000_000_000 });
    importSolveHistory([live, deleted]);
    const exported = exportSolveHistory();
    expect(exported.schema).toBe("cfop-solver-timer-history");
    expect(exported.entries.map(entry => entry.id)).toEqual(["live"]);
    expect(readSolveHistory().map(entry => entry.id)).toEqual(["live"]);
  });

  it("keeps the newest entry first and keeps all 600 entries", () => {
    const raw = Array.from({ length: 600 }, (_, index) =>
      validEntry({
        id: `entry-${index}`,
        createdAt: 1_700_000_000_000 + index * 1_000,
      }),
    );
    const imported = importSolveHistory(raw);
    expect(imported).toHaveLength(600);
    expect(readSolveHistory()[0].id).toBe("entry-599");
  });

  it("addSolveHistory stores a normalized entry and reads it back", () => {
    const entry = addSolveHistory({
      elapsedMs: 10_000,
      inspectionMs: 500,
      input: solvedScramble,
      inputKind: "scramble",
      moves: 12,
    });
    expect(entry.penalty).toBe("none");
    expect(readSolveHistory()[0].id).toBe(entry.id);
  });

  it("addSolveHistory round-trips the bluetooth source and legacy entries stay undefined", () => {
    const fromMat = addSolveHistory({
      elapsedMs: 10_500,
      inspectionMs: 0,
      input: solvedScramble,
      inputKind: "scramble",
      moves: 14,
      source: "bluetooth",
    });
    expect(fromMat.source).toBe("bluetooth");
    expect(readSolveHistory()[0]?.source).toBe("bluetooth");

    const fromCube = addSolveHistory({
      elapsedMs: 9_900,
      inspectionMs: 0,
      input: solvedScramble,
      inputKind: "scramble",
      moves: 16,
      source: "smartcube",
    });
    expect(fromCube.source).toBe("smartcube");
    expect(readSolveHistory()[0]?.source).toBe("smartcube");

    const fromVideo = addSolveHistory({
      elapsedMs: 21_300,
      inspectionMs: 0,
      input: solvedScramble,
      inputKind: "scramble",
      moves: 52,
      source: "video",
    });
    expect(fromVideo.source).toBe("video");
    expect(readSolveHistory()[0]?.source).toBe("video");

    const imported = importSolveHistory([validEntry()]);
    expect(imported[0]?.source).toBeUndefined();
  });

  it("importSolveHistory keeps an unknown source out instead of storing it", () => {
    const imported = importSolveHistory([
      validEntry({ source: "telepathy" }),
    ]);
    expect(imported[0]?.source).toBeUndefined();
  });

  it("giữ thời điểm từng nước của solve smart cube và bỏ khi không khớp lời giải", () => {
    const saved = addSolveHistory({
      elapsedMs: 4_000,
      inspectionMs: 0,
      input: solvedScramble,
      inputKind: "scramble",
      moves: 3,
      source: "smartcube",
      solution: "R U R'",
      moveTimes: [0, 180, 420.4],
    });
    expect(saved.moveTimes).toEqual([0, 180, 420]);
    expect(readSolveHistory()[0]?.moveTimes).toEqual([0, 180, 420]);

    const [edited] = updateSolveHistory(saved.id, { solution: "R U" });
    expect(edited.moveTimes).toBeUndefined();
  });

  it("từ chối nhịp không hợp lệ (giảm dần, âm, không phải số, quá dài)", () => {
    const bad = [
      [0, 200, 100],
      [0, -5, 10],
      [0, "x", 10],
      Array.from({ length: 401 }, (_, index) => index),
    ];
    for (const moveTimes of bad) {
      const [entry] = importSolveHistory([
        validEntry({ solution: "R U R'", moveTimes }),
      ]);
      expect(entry?.moveTimes).toBeUndefined();
    }
  });
});

describe("lượt FMC trong lịch sử chung", () => {
  it("lưu số nước, ghi chú và thời gian dùng; hiển thị theo số nước thay vì giờ", async () => {
    const { formatSolveResult } = await import("./solveHistory");
    const item = addSolveHistory({ elapsedMs: 31_000, inspectionMs: 0, input: solvedScramble, inputKind: "scramble", moves: 31, eventId: "333fm", solution: "R U", fmc: { timeUsedMs: 1_800_000, notes: "EO: F" } });
    const [stored] = readSolveHistory();
    expect(stored).toMatchObject({ id: item.id, eventId: "333fm", moves: 31, fmc: { timeUsedMs: 1_800_000, notes: "EO: F" } });
    expect(formatSolveResult(stored)).toBe("31 bước");
    window.localStorage.setItem("cfop-language", "en");
    expect(formatSolveResult(stored)).toBe("31 moves");
    expect(formatSolveResult({ ...stored, penalty: "DNF" })).toBe("DNF");
  });

  it("lượt 333fm bấm giờ kiểu cũ (không có fmc) vẫn hiện thời gian thật", async () => {
    const { formatSolveResult, isFmcEntry } = await import("./solveHistory");
    addSolveHistory({ elapsedMs: 2_700_000, inspectionMs: 0, input: solvedScramble, inputKind: "scramble", moves: 0, eventId: "333fm", solution: "" });
    const [stored] = readSolveHistory();
    expect(stored.fmc).toBeUndefined();
    expect(isFmcEntry(stored)).toBe(false);
    expect(formatSolveResult(stored)).toBe("45:00.00");
  });

  it("bỏ qua dữ liệu fmc hỏng và vẫn xuất/nhập được", () => {
    importSolveHistory([validEntry({ eventId: "333fm", moves: 28, fmc: { timeUsedMs: "x", notes: 5 } })]);
    expect(readSolveHistory()[0].fmc).toEqual({ timeUsedMs: 0, notes: "" });
    const exported = exportSolveHistory();
    importSolveHistory(exported);
    expect(readSolveHistory()).toHaveLength(1);
  });
});

describe("fmcValueLabel", () => {
  it("reads an FMC record as a move count, not a time", () => {
    expect(fmcValueLabel(31_000)).toBe("31 bước");
    window.localStorage.setItem("cfop-language", "en");
    expect(fmcValueLabel(31_000)).toBe("31 moves");
  });

  it("keeps two decimals for an FMC mean, as the WCA does", () => {
    expect(fmcValueLabel(31_333.333)).toBe("31.33 bước");
  });
});

describe("tagSolveHistoryMany", () => {
  it("gắn tag cho các lượt đã chọn, bỏ qua lượt đã có tag", async () => {
    const { tagSolveHistoryMany } = await import("./solveHistory");
    window.localStorage.setItem(
      KEY,
      JSON.stringify([validEntry({ id: "a", tags: ["OH"] }), validEntry({ id: "b", tags: [] }), validEntry({ id: "c", tags: [] })]),
    );
    const { entries: next, updated } = tagSolveHistoryMany(["a", "b"], " OH ");
    expect(updated).toBe(1);
    expect(next.find(entry => entry.id === "a")?.tags).toEqual(["OH"]);
    expect(next.find(entry => entry.id === "b")?.tags).toEqual(["OH"]);
    expect(next.find(entry => entry.id === "c")?.tags).toEqual([]);
  });

  it("không đếm lượt đã đủ 12 tag", async () => {
    const { tagSolveHistoryMany } = await import("./solveHistory");
    const full = Array.from({ length: 12 }, (_, index) => `t${index}`);
    window.localStorage.setItem(KEY, JSON.stringify([validEntry({ id: "a", tags: full })]));
    const { entries, updated } = tagSolveHistoryMany(["a"], "OH");
    expect(updated).toBe(0);
    expect(entries[0].tags).toEqual(full);
  });
});

describe("setSolvePenalties", () => {
  const stored = () => new Map(readSolveHistory().map(entry => [entry.id, entry.penalty]));

  it("đổi phạt nhiều lượt, giữ nguyên lượt không chọn và lượt đã xoá, rồi trả lại đúng phạt cũ khi hoàn tác", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify([
        validEntry({ id: "a", penalty: "none" }),
        validEntry({ id: "b", penalty: "+2" }),
        validEntry({ id: "c", penalty: "none" }),
        validEntry({ id: "gone", penalty: "none", deletedAt: 1_700_000_100_000 }),
      ]),
    );
    const next = setSolvePenalties(new Map([["a", "DNF"], ["b", "DNF"], ["gone", "DNF"]]));
    expect(next.map(entry => [entry.id, entry.penalty])).toEqual([["a", "DNF"], ["b", "DNF"], ["c", "none"]]);
    expect(stored()).toEqual(new Map([["a", "DNF"], ["b", "DNF"], ["c", "none"]]));
    expect(readStoredSolveHistory().find(entry => entry.id === "gone")?.penalty).toBe("none");

    setSolvePenalties(new Map([["a", "none"], ["b", "+2"]]));
    expect(stored()).toEqual(new Map([["a", "none"], ["b", "+2"], ["c", "none"]]));
  });
});

describe("recorded trace provenance when editing detached history", () => {
  const splits = [
    {phase:"Cross" as const, markedAtMs:200, elapsedMs:200},
    {phase:"F2L" as const, markedAtMs:200, elapsedMs:0},
    {phase:"OLL" as const, markedAtMs:200, elapsedMs:0},
    {phase:"PLL" as const, markedAtMs:900, elapsedMs:700}
  ];
  const recorded = (source:"smartcube"|"video"|"manual") => addSolveHistory({
    elapsedMs:1000,inspectionMs:0,input:"R L",inputKind:"scramble",
    moves:2,source,solution:"L' R'",phaseSplits:splits,
    ...(source==="manual"?{}:{moveTimes:[200,900]})
  });
  it.each(["smartcube","video"] as const)("keeps exact normalized %s trace through formatting and metadata, then drops it for a changed scramble",source=>{
    const saved=recorded(source);
    const [formatted]=updateSolveHistory(saved.id,{input:"R1 (L1)",solution:"L3 R3",note:"review",penalty:"+2"});
    expect(formatted).toMatchObject({solution:"L' R'",moveTimes:[200,900],phaseSplits:splits,elapsedMs:1000,note:"review",penalty:"+2"});
    const [changed]=updateSolveHistory(saved.id,{input:"F U"});
    expect(changed.moveTimes).toBeUndefined();
    expect(changed.phaseSplits).toEqual([]);
    expect(changed.elapsedMs).toBe(1000);
  });
  it.each(["smartcube","video"] as const)("drops %s timings even for an equally long solved reordered sequence",source=>{
    const saved=recorded(source);
    const [edited]=updateSolveHistory(saved.id,{solution:"R' L'"});
    expect(edited.solution).toBe("R' L'");
    expect(edited.moveTimes).toBeUndefined();
    expect(edited.phaseSplits).toEqual([]);
    expect(edited.elapsedMs).toBe(1000);
  });
  it("does not erase independent manually supplied phase splits when notation changes",()=>{
    const saved=recorded("manual");
    const [edited]=updateSolveHistory(saved.id,{solution:"R' L'"});
    expect(edited.solution).toBe("R' L'");
    expect(edited.phaseSplits).toEqual(splits);
    expect(edited.elapsedMs).toBe(1000);
  });
});
