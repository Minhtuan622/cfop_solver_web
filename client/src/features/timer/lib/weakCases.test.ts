import { describe, expect, it } from "vitest";
import { detectWeakCases, samplesFromSolve, type CaseSample } from "./weakCases";
import type { SolveAnalysis } from "./solveAnalysis";

const sample = (family: "oll" | "pll", id: string, ms: number): CaseSample => ({ family, id, name: id, ms });

describe("phát hiện case yếu", () => {
  it("chỉ chọn case chậm hơn nền cả tỉ lệ lẫn mili giây, từ đủ số mẫu", () => {
    const samples = [
      ...[1000, 1100, 900, 1000].map(ms => sample("oll", "OLL-27", ms)),
      ...[1000, 1050].map(ms => sample("oll", "OLL-26", ms)),
      ...[2200, 2600, 2400].map(ms => sample("oll", "OLL-21", ms)),
      sample("oll", "OLL-1", 9000), // chỉ một mẫu: không kết luận
      ...[600, 700].map(ms => sample("pll", "PLL-Ua", ms)),
      ...[650, 640].map(ms => sample("pll", "PLL-H", ms)),
    ];
    const weak = detectWeakCases(samples);
    expect(weak.map(item => item.id)).toEqual(["OLL-21"]);
    expect(weak[0]).toMatchObject({ family: "oll", samples: 3, medianMs: 2400 });
    expect(weak[0].ratio).toBeGreaterThan(1.3);
  });

  it("không báo case chỉ chậm hơn nền vài chục mili giây", () => {
    const samples = [...Array(4)].map(() => sample("pll", "PLL-A", 300)).concat([sample("pll", "PLL-B", 430), sample("pll", "PLL-B", 440)]);
    expect(detectWeakCases(samples)).toEqual([]);
  });

  it("xếp case hay gặp và chậm lên đầu", () => {
    const base = [...Array(6)].map(() => sample("oll", "OLL-27", 1000));
    const rare = [2000, 2000].map(ms => sample("oll", "OLL-A", ms));
    const frequent = [2000, 2000, 2000, 2000].map(ms => sample("oll", "OLL-B", ms));
    expect(detectWeakCases([...base, ...rare, ...frequent]).map(item => item.id)).toEqual(["OLL-B", "OLL-A"]);
  });

  it("lấy mẫu từ pha OLL/PLL và bỏ qua skip", () => {
    const analysis = {
      phases: [
        { phase: "OLL", turns: 9, start: 0, end: 9, recognitionMs: 500, executionMs: 1500, tps: 5 },
        { phase: "PLL", turns: 12, start: 9, end: 21, recognitionMs: 800, executionMs: 1700, tps: 6 },
      ],
    } as unknown as SolveAnalysis;
    expect(samplesFromSolve({ oll: { id: "OLL-21", name: "OLL 21", auf: 0 }, pll: { id: "PLL-Ua", name: "Ua", auf: 1 } }, analysis).map(item => item.ms)).toEqual([2000, 2500]);
    expect(samplesFromSolve({ oll: "skip", pll: null }, analysis)).toEqual([]);
  });
});
