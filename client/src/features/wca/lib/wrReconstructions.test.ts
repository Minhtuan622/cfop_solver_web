import { describe, expect, it } from "vitest";
import { Alg } from "cubing/alg";
import { cube3x3x3 } from "cubing/puzzles";
import { isSquareOneAlgorithm } from "@/lib/squareOneModel";
import { parseReplayLink } from "@/lib/replayLink";
import { validateSolutionForEvent } from "@/lib/solutionValidation";
import type { TimerEventId } from "@/lib/timerEvents";
import { WR_RECONSTRUCTIONS } from "./wrReconstructions.data";
import {
  plainSolution,
  practiceHref,
  replayHref,
  squareOneSolution,
  wrStepsForLink,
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

  it("bỏ chú thích khi tạo link xem lại 3D và chỉ cho event đã kiểm (3×3, 3×3 một tay, 4×4, 5×5, Square-1)", () => {
    expect(plainSolution(attempt.solution!)).toBe("x' r' U F");
    const href = replayHref("333", attempt)!;
    expect(href.startsWith("/replay?")).toBe(true);
    const params = new URLSearchParams(href.split("?")[1]);
    expect(params.get("solution")).toBe("x' r' U F");
    expect(params.get("ms")).toBe("2760");
    // Giữ chú thích từng bước (inspection, cross...) giống phần lời giải trong hộp thoại WR.
    expect(params.get("steps")).toBe("x' // inspection\nr' U F // cross");
    expect(replayHref("333oh", attempt)).not.toBeNull();
    expect(replayHref("444", attempt)).not.toBeNull();
    expect(replayHref("666", attempt)).toBeNull();
    expect(replayHref("pyram", attempt)).toBeNull();
    expect(replayHref("333", { ...attempt, solution: undefined })).toBeNull();
  });

  it("Square-1: đổi ký hiệu reco.nz và thay xoay inspection bằng nước tương đương", () => {
    expect(squareOneSolution("y2 // inspection\n-12/0-1/ / /06 // x")).toBe("(6,6) (-1,2)/ (0,-1)/ (0,0)/ (0,0)/ (0,6)");
    expect(squareOneSolution("z2 // inspection\n20/")).toBe("(0,0)/ (6,6)/ (2,0)/");
    expect(squareOneSolution("-20/-30/")).toBe("(-2,0)/ (-3,0)/");
    expect(squareOneSolution("w // x\n20/")).toBeNull();
    expect(squareOneSolution("x'\n20/")).toBeNull();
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

describe("xem lại 3D: lời giải chạy nguyên trong khung WCA", () => {
  const REPLAY = ["333", "333oh", "444", "555", "sq1"];
  const attempts = WR_RECONSTRUCTIONS.flatMap(entry =>
    REPLAY.includes(entry.eventId)
      ? entry.attempts.filter(attempt => attempt.solution).map(attempt => ({ entry, attempt }))
      : []
  );

  it("có lời giải cho 4×4, 5×5 và Square-1", () => {
    for (const eventId of ["444", "555", "sq1"]) expect(attempts.some(({ entry }) => entry.eventId === eventId), eventId).toBe(true);
  });

  for (const { entry, attempt } of attempts) {
    it(`${entry.eventId} ${entry.kind} lượt ${attempt.n}: link giữ nguyên lời giải và khối 3D giải xong`, async () => {
      const href = replayHref(entry.eventId, attempt)!;
      expect(href, "link").not.toBeNull();
      const params = new URLSearchParams(href.split("?")[1]);
      // Không thêm xoay nào: nước đầu tiên là chính xoay inspection của người giải.
      if (entry.eventId === "sq1") expect(isSquareOneAlgorithm(params.get("solution")!)).toBe(true);
      else expect(params.get("solution")).toBe(plainSolution(attempt.solution!).replace(/\s+/g, " "));
      expect(params.get("frame")).toBe("wca");
      const link = parseReplayLink("?" + href.split("?")[1])!;
      expect(link.frame).toBe("wca");
      const result = await validateSolutionForEvent(entry.eventId as TimerEventId, link.scramble, link.solution);
      expect(result.ok, "khối giải xong").toBe(true);
    });
  }
});

describe("wrStepsForLink: link xem lại cũ không có tham số steps", () => {
  const withSolution = WR_RECONSTRUCTIONS.flatMap(entry =>
    entry.attempts.filter(attempt => attempt.solution && ["333", "444", "555", "sq1", "333oh"].includes(entry.eventId)).map(attempt => ({ entry, attempt }))
  );

  it("tìm lại lời giải kèm chú thích từ event, scramble và lời giải trong link", () => {
    expect(withSolution.length).toBeGreaterThan(0);
    for (const { entry, attempt } of withSolution) {
      const params = new URLSearchParams(replayHref(entry.eventId, attempt)!.split("?")[1]);
      const found = wrStepsForLink(entry.eventId, params.get("scramble")!, params.get("solution")!);
      expect(found, `${entry.eventId} ${entry.kind} lượt ${attempt.n}`).toBe(attempt.solution);
    }
  });

  it("không trả về gì khi lời giải hay scramble không phải của lượt kỷ lục", () => {
    const { entry, attempt } = withSolution[0]!;
    expect(wrStepsForLink(entry.eventId, attempt.scramble!, "R U R' U'")).toBeNull();
    expect(wrStepsForLink(entry.eventId, "R U", plainSolution(attempt.solution!))).toBeNull();
    expect(wrStepsForLink("666", attempt.scramble!, plainSolution(attempt.solution!))).toBeNull();
  });
});
