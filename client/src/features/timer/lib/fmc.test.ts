// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { invertAlgorithm } from "@/lib/fastCube";
import {
  assembleFmcSolution, countObtm, emptyFmcAttempt, fmcMean, fmcResults, fmcRemainingMs, FMC_TIME_LIMIT_MS, normalizeFmcMove, parseFmcNotes,
  readFmcAttempt, validateFmcSolution, writeFmcAttempt,
} from "./fmc";

const SCRAMBLE = "R' U' F R U R' U' F2 D L2 B2";

describe("đếm nước OBTM", () => {
  it("nước mặt, nước lớp ngoài và nửa vòng tính 1; lát giữa 2; xoay 0", () => {
    expect(countObtm(["R", "U2", "F'"])).toBe(3);
    expect(countObtm(["r", "u2"])).toBe(2);
    expect(countObtm(["M", "E2"])).toBe(4);
    expect(countObtm(["x", "y'", "z2", "R"])).toBe(1);
  });
});

describe("đọc ghi chú FMC", () => {
  it("nhận nhãn, ghi chú, nước viết lạ và quy về ký hiệu chuẩn", () => {
    const parse = parseFmcNotes("EO: F’ R2' Rw // cạnh tốt\nblock: U D");
    expect(parse.errors).toEqual([]);
    expect(parse.lines.map(line => line.label)).toEqual(["EO", "block"]);
    expect(parse.lines[0].comment).toBe("cạnh tốt");
    expect(parse.normal).toEqual(["F'", "R2", "r", "U", "D"]);
  });

  it("ngoặc là nước trên scramble nghịch đảo, có thể trải qua nhiều dòng", () => {
    const parse = parseFmcNotes("EO: R U (F\nD) L");
    expect(parse.normal).toEqual(["R", "U", "L"]);
    expect(parse.inverse).toEqual(["F", "D"]);
    expect(parse.lines[1].steps[0]).toMatchObject({ move: "D", inverse: true });
  });

  it("báo lỗi nước lạ, ngoặc lồng và ngoặc thiếu", () => {
    expect(parseFmcNotes("R Q U").errors).toEqual([{ kind: "unknownMove", line: 1, token: "Q" }]);
    expect(parseFmcNotes("((R))").errors.some(error => error.kind === "nested")).toBe(true);
    expect(parseFmcNotes("R)").errors.some(error => error.kind === "unbalanced")).toBe(true);
    expect(parseFmcNotes("(R").errors.some(error => error.kind === "unbalanced")).toBe(true);
  });

  it("nhận dấu phẩy kiểu ′ và cách viết R'2", () => {
    expect(normalizeFmcMove("R′")).toBe("R'");
    expect(normalizeFmcMove("R'2")).toBe("R2");
    expect(parseFmcNotes("F′ U'2 Rw′").normal).toEqual(["F'", "U2", "r'"]);
  });

  it("không nhận nước lát giữa M, E, S vì luật WCA không cho", () => {
    const parse = parseFmcNotes("R M' U\nE2 S");
    expect(parse.errors).toEqual([
      { kind: "sliceMove", line: 1, token: "M'" },
      { kind: "sliceMove", line: 2, token: "E2" },
      { kind: "sliceMove", line: 2, token: "S" },
    ]);
    expect(parse.normal).toEqual(["R", "U"]);
  });

  it("normalizeFmcMove chặn ký hiệu sai", () => {
    expect(normalizeFmcMove("R3")).toBe("R'");
    expect(normalizeFmcMove("Rx")).toBeNull();
    expect(normalizeFmcMove("")).toBeNull();
  });
});

describe("ghép lời giải và kiểm tra", () => {
  const solution = invertAlgorithm(SCRAMBLE).split(" ");

  it("lời giải đúng được chấp nhận và có số nước OBTM", () => {
    expect(validateFmcSolution(SCRAMBLE, solution)).toEqual({ status: "ok", moves: countObtm(solution) });
  });

  it("NISS: viết nửa sau trong ngoặc dưới dạng nước trên scramble nghịch đảo vẫn ra đúng lời giải", () => {
    const head = solution.slice(0, 5);
    const tail = solution.slice(5);
    // Nửa sau của lời giải = nghịch đảo của nước gõ trong ngoặc.
    const typedInverse = invertAlgorithm(tail.join(" ")).split(" ");
    const parse = parseFmcNotes(`skeleton: ${head.join(" ")}\ninsertion: (${typedInverse.join(" ")})`);
    expect(assembleFmcSolution(parse)).toEqual([...head, ...tail]);
    expect(validateFmcSolution(SCRAMBLE, assembleFmcSolution(parse)).status).toBe("ok");
  });

  it("từ chối lời giải rỗng, chưa giải xong, quá dài hoặc có nước lạ", () => {
    expect(validateFmcSolution(SCRAMBLE, []).status).toBe("empty");
    expect(validateFmcSolution(SCRAMBLE, solution.slice(1)).status).toBe("unsolved");
    const padded = [...solution, ...Array.from({ length: 80 }, () => "R2")];
    expect(validateFmcSolution(SCRAMBLE, padded)).toMatchObject({ status: "tooLong" });
    expect(validateFmcSolution("Q Q", solution).status).toBe("invalid");
  });

  it("xoay cả khối trong lời giải không tính nước nhưng vẫn giải đúng", () => {
    const result = validateFmcSolution(SCRAMBLE, [...solution, "y"]);
    expect(result.status).toBe("ok");
  });
});

describe("Mo3", () => {
  it("trung bình ba lượt, một DNF làm cả Mo3 DNF", () => {
    expect(fmcMean([30, 31, 32])).toBe(31);
    expect(fmcMean([30, 31, 34])).toBe(31.67);
    expect(fmcMean([30, null, 32])).toBeNull();
    expect(fmcMean([30, 31])).toBeNull();
  });
});

describe("lưu bài đang làm", () => {
  beforeEach(() => localStorage.clear());

  it("giữ nguyên ghi chú và giờ bắt đầu sau khi mở lại", () => {
    const attempt = { ...emptyFmcAttempt(SCRAMBLE, 1000), notes: "EO: F R", mo3Results: [30, null] };
    writeFmcAttempt(attempt);
    expect(readFmcAttempt()).toEqual(attempt);
    writeFmcAttempt(null);
    expect(readFmcAttempt()).toBeNull();
  });

  it("dữ liệu hỏng bị bỏ qua", () => {
    localStorage.setItem("cfop-fmc-attempt-v1", JSON.stringify({ scramble: 5 }));
    expect(readFmcAttempt()).toBeNull();
  });

  it("đồng hồ đếm ngược 60 phút theo giờ thật, hoặc không giới hạn", () => {
    const attempt = emptyFmcAttempt(SCRAMBLE, 0);
    expect(fmcRemainingMs(attempt, 0)).toBe(FMC_TIME_LIMIT_MS);
    expect(fmcRemainingMs(attempt, FMC_TIME_LIMIT_MS + 5)).toBe(0);
    expect(fmcRemainingMs({ ...attempt, unlimited: true }, 5)).toBe(Infinity);
  });
});

describe("kết quả FMC", () => {
  it("chỉ lấy lượt FMC kiểu mới, bỏ lượt 333fm bấm giờ cũ và DNF", () => {
    const fmc = { timeUsedMs: 0, notes: "" };
    expect(fmcResults([
      { eventId: "333fm", penalty: "none", moves: 31, fmc },
      { eventId: "333fm", penalty: "none", moves: 12 },
      { eventId: "333fm", penalty: "DNF", moves: 40, fmc },
      { eventId: "333", penalty: "none", moves: 50, fmc },
    ])).toEqual([31]);
  });
});
