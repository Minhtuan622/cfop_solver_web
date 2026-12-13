import { describe, expect, it } from "vitest";
import { applyFastMoves, invertAlgorithm, SOLVED_FAST_STATE } from "@/lib/fastCube";
import {
  findPattern,
  matchesPatternAnyRotation,
  patternDifficulty,
  patternMoveCount,
  patternSharePath,
  patternState,
  PLAY_PATTERNS,
  readPatternParam,
} from "./patterns";

const faces = (state: string) => Array.from({ length: 6 }, (_, face) => state.slice(face * 9, face * 9 + 9));

describe("PLAY_PATTERNS", () => {
  it("có id duy nhất và đủ tên hai ngôn ngữ", () => {
    const ids = PLAY_PATTERNS.map(pattern => pattern.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const pattern of PLAY_PATTERNS) {
      expect(pattern.nameVi.trim()).not.toBe("");
      expect(pattern.nameEn.trim()).not.toBe("");
    }
  });

  it("đủ ít nhất 20 hoa văn và không hoa văn nào trùng trạng thái với hoa văn khác", () => {
    expect(PLAY_PATTERNS.length).toBeGreaterThanOrEqual(20);
    const states = PLAY_PATTERNS.map(pattern => patternState(pattern));
    expect(new Set(states).size).toBe(states.length);
  });

  it("không hoa văn nào chỉ là khối đã giải bị xoay nguyên khối, và không trùng nhau ở mọi hướng xoay", () => {
    const states = PLAY_PATTERNS.map(pattern => [pattern.id, patternState(pattern)] as const);
    for (const [id, state] of states) expect(matchesPatternAnyRotation(state, SOLVED_FAST_STATE), id).toBe(false);
    for (let i = 0; i < states.length; i += 1) {
      for (let j = i + 1; j < states.length; j += 1) {
        expect(matchesPatternAnyRotation(states[i][1], states[j][1]), `${states[i][0]} / ${states[j][0]}`).toBe(false);
      }
    }
  });

  it.each(PLAY_PATTERNS.map(pattern => [pattern.id, pattern] as const))(
    "%s: áp lên khối đã giải không lỗi và cho trạng thái khác khối đã giải",
    (_id, pattern) => {
      const state = applyFastMoves(SOLVED_FAST_STATE, pattern.algorithm);
      expect(state).toHaveLength(54);
      expect(state).not.toBe(SOLVED_FAST_STATE);
      expect(applyFastMoves(state, invertAlgorithm(pattern.algorithm))).toBe(SOLVED_FAST_STATE);
      expect(patternState(pattern)).toBe(state);
    },
  );

  it("superflip: góc đúng chỗ, mọi cạnh đúng chỗ nhưng bị lật", () => {
    const state = patternState(findPattern("superflip")!);
    const [u, r, f, d, l, b] = faces(state);
    expect([u[0], u[2], u[6], u[8]]).toEqual(["U", "U", "U", "U"]);
    expect([d[0], d[2], d[6], d[8]]).toEqual(["D", "D", "D", "D"]);
    expect(u[1]).toBe("B");
    expect(b[1]).toBe("U");
    expect(u[7]).toBe("F");
    expect(f[1]).toBe("U");
    expect([r[4], l[4]]).toEqual(["R", "L"]);
  });

  it("bàn cờ: góc cùng màu tâm, cạnh màu đối diện", () => {
    const opposite: Record<string, string> = { U: "D", D: "U", R: "L", L: "R", F: "B", B: "F" };
    for (const face of faces(patternState(findPattern("checkerboard")!))) {
      const center = face[4];
      expect([face[0], face[2], face[6], face[8]]).toEqual([center, center, center, center]);
      expect([face[1], face[3], face[5], face[7]]).toEqual(Array(4).fill(opposite[center]));
    }
  });

  it("sáu chấm: mỗi mặt chỉ có tâm khác màu với tám sticker còn lại", () => {
    for (const face of faces(patternState(findPattern("six-dots")!))) {
      const around = new Set(face.split("").filter((_, index) => index !== 4));
      expect(around.size).toBe(1);
      expect(around.has(face[4])).toBe(false);
    }
  });

  it("bốn chấm: hai mặt trên dưới còn nguyên, bốn mặt bên có chấm màu đối diện", () => {
    const [u, r, f, d, l, b] = faces(patternState(findPattern("four-spots")!));
    expect(u).toBe("UUUUUUUUU");
    expect(d).toBe("DDDDDDDDD");
    for (const face of [r, f, l, b]) {
      expect(new Set(face.split("").filter((_, index) => index !== 4)).size).toBe(1);
    }
  });

  it("đồng hồ cát và chữ H: mọi mặt có cùng một khuôn so với tâm", () => {
    const mask = (face: string) => face.split("").map(sticker => (sticker === face[4] ? "1" : "0")).join("");
    for (const face of faces(patternState(findPattern("hourglass")!))) expect(mask(face)).toBe("111010111");
    for (const face of faces(patternState(findPattern("h-pattern")!))) expect(mask(face)).toBe("101111101");
  });
});

describe("hoa văn có khuôn riêng", () => {
  const mask = (face: string) => face.split("").map(sticker => (sticker === face[4] ? "1" : "0")).join("");

  it("dấu cộng: mọi mặt có tâm và bốn cạnh cùng màu, góc khác màu", () => {
    for (const face of faces(patternState(findPattern("plus")!))) expect(mask(face)).toBe("010111010");
  });

  it("chữ X: mọi mặt có tâm và bốn góc cùng màu, cạnh khác màu", () => {
    for (const face of faces(patternState(findPattern("x-pattern")!))) expect(mask(face)).toBe("101010101");
  });

  it("ba cột: bốn mặt có ba cột dọc ba màu khác nhau, hai mặt còn lại nguyên màu", () => {
    const columns = (face: string) => [0, 1, 2].map(column => face[column] + face[column + 3] + face[column + 6]);
    let striped = 0;
    for (const face of faces(patternState(findPattern("three-columns")!))) {
      if (new Set(face).size === 1) continue;
      striped += 1;
      const [left, middle, right] = columns(face);
      for (const column of [left, middle, right]) expect(new Set(column).size).toBe(1);
      expect(new Set([left[0], middle[0], right[0]]).size).toBe(3);
    }
    expect(striped).toBe(4);
  });

  it("cơn lốc: dải màu vắt qua cả sáu mặt, mỗi mặt đúng hai màu", () => {
    for (const face of faces(patternState(findPattern("twister")!))) expect(new Set(face).size).toBe(2);
  });

  it("sọc giữa: bốn mặt có một sọc màu khác chạy qua tâm, hai mặt còn lại nguyên màu", () => {
    const stripe = new Set(["010010010", "000111000"]);
    let striped = 0;
    for (const face of faces(patternState(findPattern("bars")!))) {
      if (new Set(face).size === 1) continue;
      striped += 1;
      expect(stripe.has(mask(face))).toBe(true);
    }
    expect(striped).toBe(4);
  });
});

describe("độ khó và chia sẻ", () => {
  it("chia mức dễ, vừa, khó theo số nước", () => {
    expect(patternDifficulty(1)).toBe("easy");
    expect(patternDifficulty(10)).toBe("easy");
    expect(patternDifficulty(11)).toBe("medium");
    expect(patternDifficulty(20)).toBe("medium");
    expect(patternDifficulty(21)).toBe("hard");
  });

  it("đếm nước bằng số token", () => {
    expect(patternMoveCount(findPattern("checkerboard")!)).toBe(6);
    expect(patternMoveCount(findPattern("superflip")!)).toBe(20);
  });

  it("link chia sẻ chỉ nhận id có trong danh sách", () => {
    expect(patternSharePath("superflip")).toBe("/play?pattern=superflip");
    expect(readPatternParam("?pattern=superflip")).toBe("superflip");
    expect(readPatternParam("?pattern=khong-co")).toBeNull();
    expect(readPatternParam("")).toBeNull();
  });
});

describe("matchesPatternAnyRotation", () => {
  it("nhận khối trùng đích và cả khối đã xoay nguyên khối", () => {
    const target = patternState(findPattern("tetris")!);
    expect(matchesPatternAnyRotation(target, target)).toBe(true);
    expect(matchesPatternAnyRotation(applyFastMoves(target, "y x'"), target)).toBe(true);
    expect(matchesPatternAnyRotation(SOLVED_FAST_STATE, target)).toBe(false);
  });
});
