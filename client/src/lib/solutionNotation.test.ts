import { describe, expect, it } from "vitest";
import { Alg } from "cubing/alg";
import { puzzles } from "cubing/puzzles";
import { TIMER_EVENT_IDS } from "@shared/timerEvents";
import {
  CLOCK_AMOUNTS,
  CLOCK_PINS,
  CLOCK_TARGETS,
  solutionNotationFor,
  supportsSolutionInput,
  tokenizeSolution,
} from "./solutionNotation";
import { validateSolutionForEvent } from "./solutionValidation";
import { timerPreviewPuzzleId, type TimerEventId } from "./timerEvents";

describe("bộ nút ký hiệu theo từng event", () => {
  it("mọi event đều có cấu hình, MBLD không hỗ trợ nhập", () => {
    for (const id of TIMER_EVENT_IDS) expect(solutionNotationFor(id)).toBeDefined();
    expect(supportsSolutionInput("333mbf")).toBe(false);
    expect(supportsSolutionInput("sq1")).toBe(true);
    expect(supportsSolutionInput("clock")).toBe(true);
  });

  it.each(TIMER_EVENT_IDS.filter(id => id !== "sq1" && id !== "clock" && id !== "333mbf"))(
    "%s: mọi nút trong bảng nút đều là nước hợp lệ của đúng loại khối",
    async id => {
      const notation = solutionNotationFor(id);
      if (notation.kind !== "moves") throw new Error("expected moves");
      const kpuzzle = await puzzles[timerPreviewPuzzleId(id)!].kpuzzle();
      const rejected: string[] = [];
      for (const group of notation.groups)
        for (const move of group.moves)
          for (const suffix of group.suffixes) {
            const token = `${move}${suffix}`;
            try {
              kpuzzle.algToTransformation(new Alg(token));
            } catch {
              rejected.push(token);
            }
          }
      expect(rejected).toEqual([]);
    }
  );

  it("Clock: mọi tổ hợp mặt số, độ lớn và dấu đều hợp lệ", async () => {
    const kpuzzle = await puzzles.clock.kpuzzle();
    const rejected: string[] = [];
    const tokens = [
      ...CLOCK_TARGETS.flatMap(target => CLOCK_AMOUNTS.flatMap(amount => [`${target}${amount}+`, `${target}${amount}-`])),
      ...CLOCK_PINS,
      "y2",
    ];
    for (const token of tokens) {
      try {
        kpuzzle.algToTransformation(new Alg(token));
      } catch {
        rejected.push(token);
      }
    }
    expect(rejected).toEqual([]);
  });
});

describe("tokenizeSolution", () => {
  it("3×3 vẫn nhận chuỗi viết liền; 4×4 nhận nước rộng và lớp trong", () => {
    expect(tokenizeSolution("333", "RUR'U'")).toEqual(["R", "U", "R'", "U'"]);
    expect(tokenizeSolution("444", "Rw U2 3Rw' x")).toEqual(["Rw", "U2", "3Rw'", "x"]);
  });
  it("Megaminx, Pyraminx, FTO tách theo khoảng trắng", () => {
    expect(tokenizeSolution("minx", "R++ D-- U' BL")).toEqual(["R++", "D--", "U'", "BL"]);
    expect(tokenizeSolution("pyram", "U L' r")).toEqual(["U", "L'", "r"]);
    expect(tokenizeSolution("fto", "BL R' F")).toEqual(["BL", "R'", "F"]);
  });
  it("Square-1 giữ nguyên (a,b)/ và dấu /", () => {
    expect(tokenizeSolution("sq1", "(1, 0)/ (3,3)/ /")).toEqual(["(1,0)/", "(3,3)/", "/"]);
  });
  it("Clock tách theo khoảng trắng, bỏ ngoặc và dấu phẩy", () => {
    expect(tokenizeSolution("clock", "UR2+ (DR3-) ALL1- y2")).toEqual(["UR2+", "DR3-", "ALL1-", "y2"]);
  });
});

// Lời giải đúng nhất không cần bộ giải: nghịch đảo của scramble.
const SCRAMBLES: Partial<Record<TimerEventId, string>> = {
  "222": "R U2 F' R U' R' F",
  "444": "Rw U2 Fw' R Uw D2 L' Bw",
  "555": "3Rw U2 Fw' R Uw D2 L' 3Bw",
  "666": "3Rw U2 Fw' R Uw D2 L' 3Bw",
  "777": "3Rw U2 Fw' R Uw D2 L' 3Bw",
  pyram: "U L' R B' u l",
  skewb: "U R' L B' U",
  minx: "R++ D-- R-- D++ U R++ D++ U'",
  fto: "F R' U B L' D BL BR'",
  clock: "UR2+ DR3- DL1+ UL5- U4+ R2- D3+ L6- ALL2+ y2 UL1- ALL3-",
};

describe("validateSolutionForEvent", () => {
  it.each(Object.entries(SCRAMBLES) as [TimerEventId, string][])(
    "%s: lời giải nghịch đảo scramble được chấp nhận, thiếu nước thì báo chưa giải xong",
    async (eventId, scramble) => {
      // y2 tự nghịch đảo nhưng Alg.invert() viết thành y2' (không hợp lệ trên Clock).
      const inverse = new Alg(scramble).invert().toString().replace("y2'", "y2");
      const ok = await validateSolutionForEvent(eventId, scramble, inverse);
      expect(ok).toMatchObject({ ok: true });
      const partial = inverse.split(" ").slice(1).join(" ");
      const wrong = await validateSolutionForEvent(eventId, scramble, partial);
      expect(wrong).toMatchObject({ ok: false, error: "unfinished" });
    }
  );

  it("chuỗi rỗng hợp lệ; nước lạ của event khác bị báo không hỗ trợ", async () => {
    expect(await validateSolutionForEvent("minx", "R++ D--", "")).toEqual({ ok: true, normalized: "", moves: 0 });
    expect(await validateSolutionForEvent("222", "R U", "M")).toMatchObject({ ok: false, error: "unsupported" });
    expect(await validateSolutionForEvent("pyram", "U", "M")).toMatchObject({ ok: false, error: "unsupported" });
  });

  it("Square-1: giải đúng thì chấp nhận, kể cả lệch một góc quay của hai lớp", async () => {
    const scramble = "(1,0)/ (3,0)/ (-1,-1)/ (0,3)/";
    // (a,b)/ = quay hai lớp rồi cắt; nghịch đảo là cắt trước, rồi quay ngược lại theo thứ tự đảo.
    const inverse = "/ (0,-3)/ (1,1)/ (-3,0)/ (-1,0)";
    expect(await validateSolutionForEvent("sq1", scramble, inverse)).toMatchObject({ ok: true });
    expect(await validateSolutionForEvent("sq1", scramble, "/ (0,-3)/ (1,1)/")).toMatchObject({ ok: false, error: "unfinished" });
  });
});
