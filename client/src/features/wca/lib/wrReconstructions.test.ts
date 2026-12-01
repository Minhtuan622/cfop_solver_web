import { describe, expect, it } from "vitest";
import { Alg } from "cubing/alg";
import { cube3x3x3 } from "cubing/puzzles";
import { applyFastMoves, validateRecordedSolution } from "@/lib/fastCube";
import { orientForCross, scrambledState, wcaSolutionToStudio } from "@/lib/scrambleOrientation";
import { WR_RECONSTRUCTIONS } from "./wrReconstructions.data";
import {
  plainSolution,
  practiceHref,
  replayHref,
  videoHref,
  wrEntriesFor,
  type WrAttempt,
} from "./wrReconstructions";

describe("dữ liệu scramble và lời giải của kỷ lục thế giới", () => {
  it("mỗi bản ghi đủ trường, đúng số lượt và chỉ có lời giải khi có nguồn", () => {
    expect(WR_RECONSTRUCTIONS.length).toBeGreaterThan(0);
    for (const entry of WR_RECONSTRUCTIONS) {
      const label = `${entry.eventId} ${entry.kind} ${entry.holder.name}`;
      expect(entry.holder.wcaId, label).toMatch(/^\d{4}[A-Z]{4}\d{2}$/);
      expect(entry.competition.date, label).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry.valueCs, label).toBeGreaterThan(0);
      if (entry.kind === "single") expect(entry.attempts, label).toHaveLength(1);
      else expect([3, 5], label).toContain(entry.attempts.length);
      for (const attempt of entry.attempts) {
        expect(attempt.scramble?.trim(), label).toBeTruthy();
        if (attempt.solution) {
          expect(attempt.source?.url, label).toMatch(/^https:\/\/reco\.nz\/solve\/\d+$/);
          expect(attempt.source?.by, label).toBeTruthy();
        }
      }
      // Lượt giữ kỷ lục single phải có thời gian đúng bằng kỷ lục.
      if (entry.kind === "single") expect(entry.attempts[0]!.timeCs, label).toBe(entry.valueCs);
    }
  });

  it("lời giải 3×3 và 3×3 một tay giải đúng scramble đi kèm", async () => {
    const kpuzzle = await cube3x3x3.kpuzzle();
    let checked = 0;
    for (const entry of WR_RECONSTRUCTIONS) {
      if (entry.eventId !== "333" && entry.eventId !== "333oh") continue;
      for (const attempt of entry.attempts) {
        if (!attempt.solution || !attempt.scramble) continue;
        const pattern = kpuzzle
          .defaultPattern()
          .applyAlg(new Alg(attempt.scramble).concat(new Alg(plainSolution(attempt.solution))));
        expect(
          pattern.experimentalIsSolved({ ignorePuzzleOrientation: true, ignoreCenterOrientation: true }),
          `${entry.eventId} ${entry.kind} lượt ${attempt.n}`
        ).toBe(true);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe("wrEntriesFor", () => {
  it("chỉ trả bản ghi khớp đúng giá trị kỷ lục hiện tại", () => {
    const current = WR_RECONSTRUCTIONS.find(entry => entry.eventId === "333" && entry.kind === "single")!;
    expect(wrEntriesFor("333", "single", current.valueCs).map(entry => entry.holder.wcaId)).toContain(current.holder.wcaId);
    // Kỷ lục bị phá (giá trị khác) thì ẩn, không hiện nhầm lượt cũ.
    expect(wrEntriesFor("333", "single", current.valueCs - 1)).toEqual([]);
    expect(wrEntriesFor("333", "average", current.valueCs)).toEqual([]);
    expect(wrEntriesFor("333", "single", null)).toEqual([]);
    expect(wrEntriesFor("333", "single", undefined)).toEqual([]);
  });

  it("giữ nhiều người cùng giữ một kỷ lục (hòa)", () => {
    const fmc = wrEntriesFor("333fm", "single", 16);
    expect(fmc.length).toBeGreaterThan(1);
    expect(new Set(fmc.map(entry => entry.holder.wcaId)).size).toBe(fmc.length);
  });
});

describe("đường dẫn từ một lượt giải kỷ lục", () => {
  const attempt: WrAttempt = {
    n: 1,
    timeCs: 276,
    scramble: "L B R2",
    solution: "x' // inspection\nr' U F // cross\n",
    source: { name: "reco.nz", url: "https://reco.nz/solve/1", by: "A", videoId: "abc_DEF-123" },
  };

  it("bỏ chú thích khi tạo link xem lại 3D và chỉ cho 3×3, 3×3 một tay", () => {
    expect(plainSolution(attempt.solution!)).toBe("x' r' U F");
    const href = replayHref("333", attempt, "D")!;
    expect(href.startsWith("/replay?")).toBe(true);
    const params = new URLSearchParams(href.split("?")[1]);
    // Khung WCA đổi sang khung của khối 3D (x2 mở đầu, liên hợp từng nước), cross mặc định ở D.
    expect(params.get("solution")).toBe("x2 x l' U B");
    expect(params.get("ms")).toBe("2760");
    expect(replayHref("333oh", attempt)).not.toBeNull();
    expect(replayHref("444", attempt)).toBeNull();
    expect(replayHref("333", { ...attempt, solution: undefined })).toBeNull();
  });

  it("link giải thử mở trang Bấm giờ với scramble của kỷ lục, và link video YouTube", () => {
    const params = new URLSearchParams(practiceHref("333", attempt)!.split("?")[1]);
    expect(params.get("event")).toBe("333");
    expect(params.get("scramble")).toBe("L B R2");
    expect(practiceHref("333", { ...attempt, scramble: undefined })).toBeNull();
    expect(videoHref(attempt.source)).toBe("https://www.youtube.com/watch?v=abc_DEF-123");
    expect(videoHref(undefined)).toBeNull();
  });
});

describe("xem lại 3D: lời giải phải giải được khối 3D của app với mọi màu cross", () => {
  const crossColors = ["U", "R", "F", "D", "L", "B"] as const;
  for (const entry of WR_RECONSTRUCTIONS) {
    if (entry.eventId !== "333" && entry.eventId !== "333oh") continue;
    for (const attempt of entry.attempts) {
      if (!attempt.solution) continue;
      it(`${entry.eventId} ${entry.kind} lượt ${attempt.n}`, () => {
        for (const crossColor of crossColors) {
          const href = replayHref(entry.eventId, attempt, crossColor)!;
          const params = new URLSearchParams(href.split("?")[1]);
          // Cùng cách trang Xem lại dựng khối: scramble bọc z2 rồi xoay theo màu cross.
          const start = orientForCross(scrambledState(params.get("scramble")!), crossColor);
          const result = validateRecordedSolution(start, params.get("solution")!);
          expect(result.valid, `cross ${crossColor}`).toBe(true);
        }
      });
    }
  }
});

describe("xem lại 3D: cross được dựng ở mặt dưới như người giải làm", () => {
  const FACES = ["U", "R", "F", "D", "L", "B"];
  // Hai nhãn dán của mỗi cạnh theo bố cục U R F D L B (9 nhãn mỗi mặt).
  const EDGES: [number, number][] = [[7, 19], [5, 10], [1, 46], [3, 37], [28, 25], [32, 16], [34, 52], [30, 43], [23, 12], [21, 41], [48, 14], [50, 39]];
  const faceOf = (index: number) => Math.floor(index / 9);
  const crossFaces = (state: string) =>
    FACES.filter((_, face) =>
      EDGES.filter(([a, b]) => faceOf(a) === face || faceOf(b) === face).every(
        ([a, b]) => state[a] === state[faceOf(a) * 9 + 4] && state[b] === state[faceOf(b) * 9 + 4]
      )
    );
  const WCA_SOLVED = "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";

  for (const entry of WR_RECONSTRUCTIONS) {
    if (entry.eventId !== "333") continue;
    for (const attempt of entry.attempts) {
      if (!attempt.solution) continue;
      it(`3×3 ${entry.kind} lượt ${attempt.n}: cross ở mặt D với mọi màu cross`, () => {
        const lines = attempt.solution!.split("\n");
        const crossLine = lines.findIndex((line, index) => index > 0 && /cross/i.test(line));
        const upToCross = plainSolution(lines.slice(0, crossLine + 1).join("\n")).replace(/2'/g, "2");
        // Khung WCA: cross của người giải nằm ở mặt D. Khối 3D phải cho thấy đúng như vậy.
        const wca = applyFastMoves(applyFastMoves(WCA_SOLVED, attempt.scramble!), upToCross);
        if (!crossFaces(wca).includes("D")) return;
        for (const crossColor of ["U", "R", "F", "D", "L", "B"] as const) {
          const moves = wcaSolutionToStudio(upToCross, crossColor)!;
          const start = orientForCross(scrambledState(attempt.scramble!), crossColor);
          expect(crossFaces(applyFastMoves(start, moves)), `cross ${crossColor}`).toContain("D");
        }
      });
    }
  }
});
