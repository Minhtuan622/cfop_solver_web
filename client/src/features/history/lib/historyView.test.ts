import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { averagesByEntry } from "./averagesAt";
import {
  average,
  filterHistory,
  groupSolvesByDay,
  historyCsv,
  historyTags,
  historyTrend,
  isSameDay,
  validTimes,
} from "./historyView";

const solve = (id: string, elapsedMs: number, extra: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry => ({
  id,
  createdAt: 1_700_000_000_000,
  eventId: "333",
  input: `R U ${id}`,
  inputKind: "scramble",
  elapsedMs,
  inspectionMs: 0,
  penalty: "none",
  solution: "",
  moves: 0,
  note: "",
  tags: [],
  ...extra,
});

describe("historyView: lọc theo phiên", () => {
  it("lọc theo phiên, phiên đã xoá hoặc không tồn tại tính là Mặc định", () => {
    const sessions = [{ id: "s1", name: "Sáng", eventId: "333" as const, kind: "normal" as const, createdAt: 1 }];
    const entries = [solve("a", 1000, { sessionId: "s1" }), solve("b", 2000), solve("c", 3000, { sessionId: "ma" })];
    const base = { query: "", tag: "all", eventFilter: "all" as const };
    expect(filterHistory(entries, { ...base, sessionFilter: "s1" }, sessions).map(item => item.id)).toEqual(["a"]);
    expect(filterHistory(entries, { ...base, sessionFilter: "default" }, sessions).map(item => item.id)).toEqual(["b", "c"]);
    expect(filterHistory(entries, base, sessions)).toHaveLength(3);
  });
});

describe("historyView", () => {
  it("lọc theo loại khối, tag và từ khoá (không phân biệt hoa thường)", () => {
    const entries = [
      solve("a", 10_000, { tags: ["oh"], note: "Sub-10" }),
      solve("b", 12_000, { eventId: "fto", tags: ["oh"] }),
      solve("c", 14_000),
    ];
    const ids = (list: SolveHistoryEntry[]) => list.map(item => item.id);
    expect(ids(filterHistory(entries, { query: "", tag: "all", eventFilter: "all" }))).toEqual(["a", "b", "c"]);
    expect(ids(filterHistory(entries, { query: "", tag: "all", eventFilter: "fto" }))).toEqual(["b"]);
    expect(ids(filterHistory(entries, { query: "", tag: "oh", eventFilter: "all" }))).toEqual(["a", "b"]);
    expect(ids(filterHistory(entries, { query: "  SUB-10 ", tag: "all", eventFilter: "all" }))).toEqual(["a"]);
    expect(historyTags([solve("x", 1, { tags: ["b", "a"] }), solve("y", 1, { tags: ["a"] })])).toEqual(["a", "b"]);
  });

  it("bỏ DNF khỏi thời gian hợp lệ và tính trung bình", () => {
    const valid = validTimes([solve("a", 10_000), solve("b", 9_000, { penalty: "DNF" }), solve("c", 12_000, { penalty: "+2" })]);
    expect(valid).toEqual([10_000, 14_000]);
    expect(average(valid)).toBe(12_000);
    expect(average([])).toBe(0);
  });

  it("vẽ tối đa 30 lượt theo thứ tự thời gian, ao5 từ lượt thứ năm, DNF đứt đường", () => {
    const entries = Array.from({ length: 40 }, (_, index) => solve(`s${index}`, (40 - index) * 1000, { createdAt: 1_700_000_000_000 - index }));
    const chart = historyTrend(entries);
    expect(chart).toHaveLength(30);
    expect(chart[0]).toMatchObject({ solve: 1, seconds: 11, ao5: 9 });
    expect(chart[29]).toMatchObject({ solve: 30, seconds: 40, ao5: 38 });

    const short = historyTrend([solve("b", 2_000, { penalty: "DNF" }), solve("a", 1_000)]);
    expect(short).toEqual([
      { solve: 1, seconds: 1, ao5: null },
      { solve: 2, seconds: null, ao5: null },
    ]);
  });

  it("keeps separate stored event/session cohorts, including legacy default and unknown sessions", () => {
    const history = Array.from({ length: 5 }, (_, i) => [
      solve(`default-${i}`, 10000, { createdAt: 100 + 10*i, sessionId: i%2 ? "default" : undefined }),
      solve(`unknown-${i}`, 20000, { createdAt: 101 + 10*i, sessionId: "unknown" }),
      solve(`other-${i}`, 4000, { createdAt: 102 + 10*i, eventId: "222", penalty: i===0 || i===1 ? "DNF" : "none" }),
    ]).flat().sort((a,b)=>b.createdAt-a.createdAt);
    const values = historyTrend(history.slice(0,3), averagesByEntry(history));
    expect(values).toEqual([
      { solve: 1, seconds: 10, ao5: 10 },
      { solve: 2, seconds: 20, ao5: 20 },
      { solve: 3, seconds: 4, ao5: null },
    ]);
    const fmc = Array.from({length:5},(_,i)=>solve(`fmc-${i}`,20000,{eventId:"333fm",createdAt:200-i}));
    expect(historyTrend(fmc).every(point=>point.ao5===null)).toBe(true);
  });

  it("giữ nguyên cột và định dạng file CSV", () => {
    const csv = historyCsv([solve("a", 12_340, { tags: ["x", "y"], note: 'nói "hay"', multiBlindScrambles: ["R", "U"] })]);
    const [header, row] = csv.split(/\n(?=")/);
    expect(header).toBe('"timestamp","event","base_time_ms","inspection_ms","penalty","result","scramble","mbl_scrambles","solution","note","tags","ao5","ao12"');
    expect(row).toContain('"2023-11-14T22:13:20.000Z","333","12340","0","none"');
    expect(row).toContain('"R\nU"');
    expect(row).toContain('"nói ""hay"""');
    expect(row.endsWith('"x|y","",""')).toBe(true);
  });

  it("chặn ô chữ bị Excel chạy như công thức, giữ nguyên +2", () => {
    const csv = historyCsv([solve("a", 12_340, { penalty: "+2", note: "=1+1", tags: ["-A1"] })]);
    expect(csv).toContain(`"'=1+1"`);
    expect(csv).toContain(`"'-A1"`);
    expect(csv).toContain(`"+2"`);
  });

  it("exports historical averages from the stored session, not interleaved practice or other sessions", () => {
    const history = Array.from({ length: 5 }, (_, index) => [
      solve(`normal-${index}`, 15_009, { createdAt: 1_700_000_000_000 + index * 3 }),
      solve(`practice-${index}`, 1000, { createdAt: 1_700_000_000_001 + index * 3, sessionId: "practice:oll" }),
      solve(`named-${index}`, 30_000, { createdAt: 1_700_000_000_002 + index * 3, sessionId: "named" }),
    ]).flat();
    const rows = historyCsv([history[9], history[12], history[13]], history).split(/\n(?=")/);
    expect(rows[1].endsWith('"",""')).toBe(true);
    expect(rows[2].endsWith('"00:15.00",""')).toBe(true);
    expect(rows[3].endsWith('"00:01.00",""')).toBe(true);
  });

  it("ghi ao5 lúc đó tính trên cả lịch sử, không theo bộ lọc đang xuất", () => {
    const history = [1, 2, 3, 4, 5, 6].map(n => solve(`s${n}`, n * 1000, { createdAt: 1_700_000_000_000 + n }));
    const rows = historyCsv([history[5], history[3]], history).split(/\n(?=")/);
    expect(rows[1].endsWith('"00:04.00",""')).toBe(true);
    expect(rows[2].endsWith('"",""')).toBe(true);
  });
});

describe("groupSolvesByDay", () => {
  const day = (offset: number, hour = 12) => new Date(2026, 5, 10 - offset, hour).getTime();
  it("gom theo ngày giữ thứ tự và lấy lượt tốt nhất hợp lệ của từng ngày", () => {
    const groups = groupSolvesByDay([
      solve("a", 14_000, { createdAt: day(0, 20) }),
      solve("b", 11_000, { createdAt: day(0, 10), penalty: "DNF" }),
      solve("c", 13_000, { createdAt: day(0, 9), penalty: "+2" }),
      solve("d", 12_500, { createdAt: day(1) }),
    ]);
    expect(groups.map(group => group.entries.map(item => item.id))).toEqual([["a", "b", "c"], ["d"]]);
    expect(groups[0]?.best).toBe(14_000);
    expect(groups[1]?.best).toBe(12_500);
  });

  it("đánh dấu ngày có nhiều loại Rubik", () => {
    const groups = groupSolvesByDay([
      solve("a", 14_000, { createdAt: day(0, 20), eventId: "666" }),
      solve("b", 11_000, { createdAt: day(0, 10) }),
      solve("c", 12_000, { createdAt: day(1) }),
    ]);
    expect(groups.map(group => group.mixed)).toEqual([true, false]);
  });

  it("ngày không có lượt hợp lệ thì best là null", () => {
    const groups = groupSolvesByDay([solve("x", 9_000, { createdAt: day(0), penalty: "DNF" })]);
    expect(groups[0]?.best).toBeNull();
  });

  it("isSameDay so theo lịch địa phương", () => {
    expect(isSameDay(day(0, 1), day(0, 23))).toBe(true);
    expect(isSameDay(day(0), day(1))).toBe(false);
  });
});

describe("historyView: lọc theo khoảng thời gian", () => {
  it("chỉ giữ các lượt trong số ngày đã chọn, kết hợp được với từ khoá", () => {
    const now = 1_700_000_000_000;
    const day = 86_400_000;
    const entries = [
      solve("hom-nay", 1000, { createdAt: now - 1000, note: "OH" }),
      solve("tuan-truoc", 2000, { createdAt: now - 6 * day }),
      solve("thang-truoc", 3000, { createdAt: now - 20 * day, note: "OH" }),
      solve("nam-ngoai", 4000, { createdAt: now - 200 * day }),
    ];
    const base = { query: "", tag: "all", eventFilter: "all" as const };
    const ids = (rangeDays: 7 | 30 | 90 | 365 | "all", query = "") => filterHistory(entries, { ...base, query, rangeDays }, [], now).map(item => item.id);
    expect(ids(7)).toEqual(["hom-nay", "tuan-truoc"]);
    expect(ids(30)).toEqual(["hom-nay", "tuan-truoc", "thang-truoc"]);
    expect(ids(365)).toHaveLength(4);
    expect(ids("all")).toHaveLength(4);
    expect(ids(30, "oh")).toEqual(["hom-nay", "thang-truoc"]);
  });
});

describe("historyView: tìm theo thời gian", () => {
  it("gõ <10 hay >20 là lọc theo thời gian đã tính phạt, DNF không khớp", async () => {
    const { timeQuery } = await import("./historyView");
    const entries = [
      solve("nhanh", 9_500),
      solve("cong-hai", 8_500, { penalty: "+2" }),
      solve("cham", 21_000),
      solve("dnf", 7_000, { penalty: "DNF" }),
      solve("muoi", 10_000, { note: "<10 hôm nay" }),
    ];
    const base = { tag: "all", eventFilter: "all" as const };
    const ids = (query: string) => filterHistory(entries, { ...base, query }).map(item => item.id);
    expect(ids("<10")).toEqual(["nhanh"]);
    expect(ids("<=10")).toEqual(["nhanh", "muoi"]);
    expect(ids("> 20")).toEqual(["cham"]);
    expect(ids("<10,6s")).toEqual(["nhanh", "cong-hai", "muoi"]);
    expect(timeQuery("R U R'")).toBeNull();
  });
});

describe("historyView: từ khoá pb, dnf, +2", () => {
  it("lọc lượt kỷ lục và lượt bị phạt", () => {
    const entries = [solve("a", 9_000), solve("b", 12_000, { penalty: "DNF" }), solve("c", 11_000, { penalty: "+2" })];
    const base = { tag: "all", eventFilter: "all" as const };
    const ids = (query: string) => filterHistory(entries, { ...base, query }, [], Date.now(), id => id === "a").map(item => item.id);
    expect(ids("PB")).toEqual(["a"]);
    expect(ids("dnf")).toEqual(["b"]);
    expect(ids("+2")).toEqual(["c"]);
  });
});

describe("historyView: gõ nhiều từ khoá cùng lúc", () => {
  it("oh <15 pb lọc đủ cả ba điều kiện, phần chữ còn lại tìm như thường", () => {
    const entries = [
      solve("oh-nhanh-pb", 14_000, { eventId: "333oh", note: "tối nay" }),
      solve("oh-nhanh", 13_000, { eventId: "333oh" }),
      solve("oh-cham-pb", 18_000, { eventId: "333oh" }),
      solve("3x3-pb", 9_000),
    ];
    const base = { tag: "all", eventFilter: "all" as const };
    const records = new Set(["oh-nhanh-pb", "oh-cham-pb", "3x3-pb"]);
    const ids = (query: string) => filterHistory(entries, { ...base, query }, [], Date.now(), id => records.has(id)).map(item => item.id);
    expect(ids("oh <15 pb")).toEqual(["oh-nhanh-pb"]);
    expect(ids("OH < 15")).toEqual(["oh-nhanh-pb", "oh-nhanh"]);
    expect(ids("oh tối")).toEqual(["oh-nhanh-pb"]);
    expect(ids("3x3 pb")).toEqual(["3x3-pb"]);
  });

  it("không có từ khoá thì tìm nguyên câu như trước", () => {
    const entries = [solve("a", 9_000, { note: "R U R' U' đẹp" }), solve("b", 9_000, { note: "U R" })];
    const base = { tag: "all", eventFilter: "all" as const };
    expect(filterHistory(entries, { ...base, query: "R U R'" }).map(item => item.id)).toEqual(["a"]);
  });
});
