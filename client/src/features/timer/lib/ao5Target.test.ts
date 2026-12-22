import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { ao5Target, nextAverageRange } from "./ao5Target";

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
    // x trong khoảng 11..15: ao5 = (12 + 13 + x)/3 khi 11<=x<=15 -> làm tròn còn < 13.00 khi x < 13.99.
    const entries = newestFirst(solve(11000), solve(12000), solve(13000), solve(14000), solve(15000), solve(11000), solve(12000), solve(13000), solve(15000));
    expect(ao5Target(entries)).toEqual({ kind: "under", ms: 13990 });
  });

  it("tính trên thời gian đã cắt tới phần trăm giây", () => {
    // 14.005 ghi là 14.00. Bốn lượt gần nhất: 11, 12, 13, 15: x = 13.99 làm tròn thành 13.00, không phá.
    const entries = newestFirst(solve(11000), solve(12000), solve(13000), solve(14005), solve(15000), solve(11000), solve(12000), solve(13000), solve(15000));
    expect(ao5Target(entries)).toEqual({ kind: "under", ms: 13990 });
  });

  it("đã có một DNF trong bốn lượt gần nhất thì lượt kế không được DNF", () => {
    const entries = newestFirst(solve(14000), solve(15000), solve(16000), solve(17000), solve(13000), solve(10000), solve(11000, "DNF"), solve(12000), solve(13000));
    // Kỷ lục là (12+13+13)/3 = 12.67 từ 5 lượt cuối. Lượt kế x >= 10: bỏ 10 và DNF, còn (12+13+x)/3 < 12.67 khi x < 13.
    expect(ao5Target(entries)).toEqual({ kind: "under", ms: 13000 });
  });

  it("tính được cả mốc ao12", () => {
    // 12 lượt cũ đều 12.00 -> kỷ lục ao12 = 12.00. 11 lượt gần nhất đều 11.00: lượt kế x, bỏ min và max, còn 10 lượt.
    // x >= 11: bỏ một 11 và x, còn mười 11 -> 11.00 < 12, phá với mọi x hữu hạn, nhưng DNF thì cũng bỏ -> vẫn 11.
    // Kỷ lục thật ra là cửa sổ gồm 11 lượt 11.00 và một lượt 12.00 = 11.00, nên lượt kế phải dưới 11.00.
    const entries = [...Array.from({ length: 11 }, () => solve(11_000)), ...Array.from({ length: 12 }, () => solve(12_000))];
    expect(ao5Target(entries, 12)).toEqual({ kind: "none" });
    const faster = [solve(10_000), ...Array.from({ length: 10 }, () => solve(11_000)), ...Array.from({ length: 12 }, () => solve(12_000))];
    // 11 lượt gần nhất: 10 và mười 11. Kỷ lục = cửa sổ (10, mười 11, một 12) = bỏ 10 và 12 -> 11.00.
    // Lượt kế x < 10: bỏ x và một 11 -> (10 + chín 11)/10 = 10.9 < 11, phá. Với 10 <= x < 11: bỏ 10 và 11... trung bình làm tròn < 11.00 khi x < 10.95.
    expect(ao5Target(faster, 12)).toEqual({ kind: "under", ms: 10_950 });
  });
});


describe("khoảng ao5 sau lượt kế", () => {
  it("cần 4 lượt; nhanh nhất có thể và khi lượt kế DNF", () => {
    expect(nextAverageRange(newestFirst(solve(10000), solve(11000), solve(12000)), 5)).toBeNull();
    expect(nextAverageRange(newestFirst(solve(10000), solve(11000), solve(12000), solve(13000)), 5)).toEqual({ best: 11000, worst: 12000 });
  });
});
