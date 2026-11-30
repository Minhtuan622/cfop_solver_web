import { describe, expect, it } from "vitest";
import { activeFollowStep, phaseFollowSteps, chunkFollowSteps } from "./followSteps";

const PHASES = [
  { name: "cross", moves: ["U2", "F2", "U2", "D'", "B'", "R"] },
  { name: "empty", moves: [] },
  { name: "f2l_BR", moves: ["B'", "U", "B2", "U", "B'"] },
  { name: "oll", moves: ["U", "r'", "U"] },
];

describe("các bước làm theo", () => {
  it("lời giải chia theo giai đoạn của phương pháp, bỏ giai đoạn trống và cộng dồn vị trí", () => {
    const steps = phaseFollowSteps(PHASES, name => name.toUpperCase());
    expect(steps.map(step => step.key)).toEqual(["cross", "f2l_BR", "oll"]);
    expect(steps.map(step => [step.start, step.end])).toEqual([[0, 6], [6, 11], [11, 14]]);
    expect(steps[1]!.title).toBe("F2L_BR");
  });

  it("lời giải ngắn chia nhóm 7 nước, nhóm cuối có thể ít hơn", () => {
    const moves = Array.from({ length: 21 }, (_, i) => `M${i}`);
    const steps = chunkFollowSteps(moves, (i, n) => `${i}/${n}`);
    expect(steps).toHaveLength(3);
    expect(steps.map(step => step.title)).toEqual(["1/3", "2/3", "3/3"]);
    expect(steps[2]!.moves).toHaveLength(7);
    const odd = chunkFollowSteps(Array.from({ length: 10 }, (_, i) => `M${i}`), (i, n) => `${i}/${n}`);
    expect(odd.map(step => step.moves.length)).toEqual([7, 3]);
    expect(odd[1]).toMatchObject({ start: 7, end: 10 });
  });

  it("không có nước nào thì không có bước", () => {
    expect(chunkFollowSteps([], () => "")).toEqual([]);
    expect(activeFollowStep([], 3)).toBe(-1);
  });

  it("bước hiện tại theo con trỏ: 0 thuộc bước đầu, biên thuộc bước vừa xong", () => {
    const steps = phaseFollowSteps(PHASES, name => name);
    expect(activeFollowStep(steps, 0)).toBe(0);
    expect(activeFollowStep(steps, 1)).toBe(0);
    expect(activeFollowStep(steps, 6)).toBe(0);
    expect(activeFollowStep(steps, 7)).toBe(1);
    expect(activeFollowStep(steps, 14)).toBe(2);
    expect(activeFollowStep(steps, 99)).toBe(2);
  });
});
