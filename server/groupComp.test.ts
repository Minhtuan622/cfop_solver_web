import { describe, expect, it } from "vitest";
import {
  COMP_EVENT_IDS,
  attemptCentis,
  compSummary,
  defaultCompFormat,
  formatAttempt,
  formatCentis,
  mergeAttempts,
  rankStandings,
  type CompAttempt,
} from "../shared/groupComp";

const t = (ms: number): CompAttempt => ({ ms, penalty: "none" });
const plus2 = (ms: number): CompAttempt => ({ ms, penalty: "+2" });
const DNF: CompAttempt = { ms: 0, penalty: "DNF" };
const DNS: CompAttempt = { ms: 0, penalty: "DNS" };

describe("giải CLB offline", () => {
  it("không có FMC, MBLD và chọn thể thức mặc định như WCA", () => {
    expect(COMP_EVENT_IDS).not.toContain("333fm");
    expect(COMP_EVENT_IDS).not.toContain("333mbf");
    expect(defaultCompFormat("333")).toBe("ao5");
    expect(defaultCompFormat("777")).toBe("mo3");
    expect(defaultCompFormat("333bf")).toBe("bo3");
  });

  it("cắt tới phần trăm giây, cộng +2 sau khi cắt, từ 10 phút thì làm tròn tới giây", () => {
    expect(attemptCentis(t(12_349))).toBe(1234);
    expect(attemptCentis(plus2(12_349))).toBe(1434);
    expect(attemptCentis(t(600_499))).toBe(60_000);
    expect(attemptCentis(t(600_500))).toBe(60_100);
    expect(attemptCentis(DNS)).toBeNull();
  });

  it("Ao5 bỏ lượt nhanh nhất và chậm nhất, làm tròn trung bình", () => {
    const summary = compSummary("ao5", [t(10_000), t(11_000), t(12_000), t(13_010), t(30_000)]);
    expect(summary).toEqual({ entered: 5, best: 1000, average: 1200 });
    expect(compSummary("ao5", [t(10_000), t(10_000), t(10_000), t(10_020), t(10_000)]).average).toBe(1000);
    expect(compSummary("ao5", [t(10_000), t(10_010), t(10_010), t(10_000), t(10_010)]).average).toBe(1001);
  });

  it("Ao5 chịu được một DNF, hai DNF thì DNF", () => {
    expect(compSummary("ao5", [t(10_000), DNF, t(12_000), t(13_000), t(14_000)]).average).toBe(1300);
    expect(compSummary("ao5", [t(10_000), DNF, DNS, t(13_000), t(14_000)])).toEqual({ entered: 5, best: 1000, average: null });
  });

  it("Mo3 có DNF là DNF, Bo3 không lấy trung bình, chưa đủ lượt chưa có trung bình", () => {
    expect(compSummary("mo3", [t(10_000), t(11_000), t(12_000)]).average).toBe(1100);
    expect(compSummary("mo3", [t(10_000), DNF, t(12_000)]).average).toBeNull();
    expect(compSummary("bo3", [DNF, t(45_000), t(41_000)])).toEqual({ entered: 3, best: 4100, average: undefined });
    expect(compSummary("ao5", [t(10_000), null, null, null, null])).toEqual({ entered: 1, best: 1000, average: undefined });
  });

  it("xếp theo trung bình rồi lượt tốt nhất, DNF đứng sau, bằng nhau cùng hạng", () => {
    const five = (...values: number[]) => values.map(t);
    const rows = rankStandings("ao5", [
      { name: "Chưa thi", attempts: [] },
      { name: "DNF", attempts: [t(5_000), DNF, DNF, t(6_000), t(7_000)] },
      { name: "Nhì", attempts: five(9_500, 10_000, 10_000, 10_000, 12_000) },
      { name: "Nhất", attempts: five(9_000, 10_000, 10_000, 10_000, 12_000) },
      { name: "Đồng nhì", attempts: five(9_500, 10_000, 10_000, 10_000, 11_000) },
    ]);
    expect(rows.map(row => [row.name, row.rank])).toEqual([
      ["Nhất", 1],
      ["Đồng nhì", 2],
      ["Nhì", 2],
      ["DNF", 4],
      ["Chưa thi", null],
    ]);
  });

  it("Bo3 xếp theo lượt tốt nhất", () => {
    const rows = rankStandings("bo3", [
      { name: "A", attempts: [DNF, DNF, DNF] },
      { name: "B", attempts: [DNF, t(50_000), DNF] },
      { name: "C", attempts: [t(40_000), DNF, DNF] },
    ]);
    expect(rows.map(row => [row.name, row.rank])).toEqual([["C", 1], ["B", 2], ["A", 3]]);
  });

  it.each(["ao5", "mo3"] as const)("%s never awards a rank or trophy before all expected slots are recorded", format => {
    const count = format === "ao5" ? 5 : 3;
    const completed = Array.from({ length: count }, () => t(12_000));
    const completedDnf = Array.from({ length: count }, (_, index) => index === 0 ? t(11_000) : DNF);
    const rows = rankStandings(format, [
      { name: "Partial fast best", attempts: [t(5_000), ...Array.from({ length: count - 1 }, () => null)] },
      { name: "Partial DNF", attempts: [DNF] },
      { name: "Partial DNS", attempts: [DNS] },
      { name: "Completed DNF", attempts: completedDnf },
      { name: "Completed A", attempts: completed },
      { name: "Completed B", attempts: completed },
      { name: "Not started", attempts: [] },
    ]);
    expect(rows.slice(0, 3).map(row => [row.name, row.rank])).toEqual([
      ["Completed A", 1], ["Completed B", 1], ["Completed DNF", 3],
    ]);
    expect(rows.slice(3).every(row => row.rank === null)).toBe(true);
    expect(rows.find(row => row.name === "Partial fast best")?.summary).toEqual({ entered: 1, best: 500, average: undefined });
    expect(rankStandings(format, [{ name: "Only a partial", attempts: [t(5_000)] }])[0].rank).toBeNull();
  });

  it("Bo3 ranks an actual provisional best but not an unfinished all-DNF/DNS result", () => {
    const rows = rankStandings("bo3", [
      { name: "Partial invalid", attempts: [DNF, DNS, null] },
      { name: "Completed DNF", attempts: [DNF, DNS, DNF] },
      { name: "Partial valid", attempts: [t(9_000)] },
      { name: "Completed valid", attempts: [t(9_000), t(10_000), t(11_000)] },
      { name: "Not started", attempts: [] },
    ]);
    expect(rows.map(row => [row.name, row.rank])).toEqual([
      ["Completed valid", 1], ["Partial valid", 1], ["Completed DNF", 3],
      ["Partial invalid", null], ["Not started", null],
    ]);
  });

  it("đổi xuống Mo3, giữ lượt 4–5 kể cả khi xoá cả ba lượt hiện tại", () => {
    const current = [t(10_000), t(11_000), t(12_000), t(13_000), t(14_000)];
    const edited = mergeAttempts(3, current, current.slice(0, 3), [t(9000), null, null]);
    expect(edited).toEqual([t(9000), null, null, t(13_000), t(14_000)]);
    const cleared = mergeAttempts(3, current, current.slice(0, 3), [null, null, null])!;
    expect(cleared).toEqual([null, null, null, t(13_000), t(14_000)]);
    expect(compSummary("mo3", cleared).entered).toBe(0);
    expect(compSummary("ao5", cleared).entered).toBe(2);
  });

  it("vẫn phát hiện xung đột ô hiện tại khi giữ hai lượt ẩn", () => {
    expect(mergeAttempts(3, [t(8000), null, null, t(13_000), t(14_000)], [t(10_000), null, null], [t(9000), null, null])).toBeNull();
  });

  it("viết thời gian gọn", () => {
    expect(formatCentis(950)).toBe("9.50");
    expect(formatCentis(6234)).toBe("1:02.34");
    expect(formatCentis(62_300)).toBe("10:23");
    expect(formatAttempt(plus2(12_340))).toBe("14.34+");
    expect(formatAttempt(DNF)).toBe("DNF");
  });
});
