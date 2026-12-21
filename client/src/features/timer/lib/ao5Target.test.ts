import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { ao5Target } from "./ao5Target";

let id = 0;
const solve = (elapsedMs: number, penalty: SolveHistoryEntry["penalty"] = "none"): SolveHistoryEntry => ({
  id: `t${id++}`, createdAt: id, elapsedMs, inspectionMs: 0, input: "", inputKind: "scramble", moves: 0, penalty, solution: "", note: "", tags: [], phaseSplits: [], eventId: "333",
});
/** Viết theo thứ tự cũ tới mới cho dễ đọc, hàm nhận mới nhất trước. */
const newestFirst = (...entries: SolveHistoryEntry[]) => entries.reverse();

describe("mốc phá kỷ lục ao5", () => {
  it("chưa đủ 5 lượt thì chưa có mốc", () => {
    expect(ao5Target(newestFirst(solve(10000), solve(11000), solve(12000), solve(13000)))).toBeNull();
  });

  it("tính mốc lượt kế phải dưới để phá kỷ lục", () => {
    // Kỷ lục ao5 = (10+11+12)/3 = 11.00 từ 5 lượt đầu. Bốn lượt gần nhất: 11, 12, 13, 14.
    // Lượt kế x: nếu x <= 11 thì ao5 = (11+12+13)/3 = 12 > 11, không phá được.
    const entries = newestFirst(solve(9000), solve(10000), solve(11000), solve(12000), solve(20000), solve(11000), solve(12000), solve(13000), solve(14000));
    expect(ao5Target(entries)).toEqual({ kind: "none" });
  });

  it("có mốc khi bốn lượt gần nhất đủ nhanh", () => {
    // Kỷ lục = (12+13+14)/3 = 13.00. Bốn lượt gần nhất: 11, 12, 13, 15.
    // x trong khoảng 11..15: ao5 = (12 + 13 + x)/3 khi 11<=x<=15 -> < 13 khi x < 14.
    const entries = newestFirst(solve(11000), solve(12000), solve(13000), solve(14000), solve(15000), solve(11000), solve(12000), solve(13000), solve(15000));
    expect(ao5Target(entries)).toEqual({ kind: "under", ms: 14000 });
  });

  it("làm tròn xuống tới phần trăm giây", () => {
    // Kỷ lục = (12+13+14.005)/3. Bốn lượt gần nhất: 11, 12, 13, 15 -> mốc 14.005 làm tròn xuống 14.00.
    const entries = newestFirst(solve(11000), solve(12000), solve(13000), solve(14005), solve(15000), solve(11000), solve(12000), solve(13000), solve(15000));
    expect(ao5Target(entries)).toEqual({ kind: "under", ms: 14000 });
  });

  it("đã có một DNF trong bốn lượt gần nhất thì lượt kế không được DNF", () => {
    const entries = newestFirst(solve(14000), solve(15000), solve(16000), solve(17000), solve(13000), solve(10000), solve(11000, "DNF"), solve(12000), solve(13000));
    // Kỷ lục là (12+13+13)/3 = 12.67 từ 5 lượt cuối. Lượt kế x >= 10: bỏ 10 và DNF, còn (12+13+x)/3 < 12.67 khi x < 13.
    expect(ao5Target(entries)).toEqual({ kind: "under", ms: 13000 });
  });
});
