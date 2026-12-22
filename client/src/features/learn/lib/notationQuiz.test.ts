import { describe, expect, it } from "vitest";
import { buildQuiz, moveName, parseMoveSpec, sameSpec } from "./notationQuiz";

describe("bài kiểm tra ký hiệu", () => {
  it("phân tích ký hiệu mặt", () => {
    expect(parseMoveSpec("R'")).toEqual({ face: "R", turn: "ccw" });
    expect(parseMoveSpec("U2")).toEqual({ face: "U", turn: "half" });
    expect(parseMoveSpec("F")).toEqual({ face: "F", turn: "cw" });
    expect(parseMoveSpec("x")).toBeNull();
  });

  it("mỗi câu có 4 lựa chọn khác nhau và đúng một đáp án khớp ký hiệu", () => {
    let seed = 3;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const questions = buildQuiz(random, 40);
    for (const question of questions) {
      expect(question.options).toHaveLength(4);
      for (const [index, option] of question.options.entries()) {
        for (const other of question.options.slice(index + 1)) expect(sameSpec(option, other)).toBe(false);
      }
      const answer = question.options[question.answer]!;
      expect(moveName(answer)).toBe(question.move);
    }
    expect(new Set(questions.map(question => question.move)).size).toBeGreaterThan(8);
  });
});

describe("luyện lại câu sai", () => {
  it("chỉ hỏi đúng các nước đã sai, mỗi nước một lần", () => {
    const only = [
      { face: "R", turn: "ccw" },
      { face: "U", turn: "half" },
    ] as const;
    const questions = buildQuiz(Math.random, 10, only);
    expect(questions.map(item => item.move).sort()).toEqual(["R'", "U2"]);
  });
});
