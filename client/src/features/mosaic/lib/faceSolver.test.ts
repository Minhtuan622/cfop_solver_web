import { describe, expect, it } from "vitest";
import { FACES, faceAfter, solveFace, type Face } from "./faceSolver";

const face = (text: string) => [...text] as Face[];

describe("tìm cách xếp một mặt", () => {
  it("chiều xoay đúng như ký hiệu WCA", () => {
    // R đưa cột phải của mặt trước lên trên.
    expect(faceAfter(["R"])).toEqual(face("UUFUUFUUF"));
    // F đưa hàng dưới mặt trên sang phải và kéo mặt trái lên.
    expect(faceAfter(["F"])).toEqual(face("UUUUUULLL"));
  });

  it("mặt đã sẵn thì không xoay", () => {
    expect(solveFace(face("UUUUUUUUU"))).toEqual([]);
  });

  it("một nước thì tìm ra một nước", () => {
    expect(solveFace(face("UUFUUFUUF"))).toEqual(["R"]);
  });

  it("mặt bất kỳ đều xếp được và đúng màu", () => {
    let seed = 7;
    const random = () => (seed = (seed * 48271) % 2147483647) % 6;
    const targets = [face("RRRRURRRR"), face("DDDDUDDDD"), face("URURURURU")];
    for (let i = 0; i < 12; i += 1) targets.push(Array.from({ length: 9 }, (_, cell) => (cell === 4 ? "U" : FACES[random()]!)));
    for (const target of targets) {
      // Màu đối diện nhau không nằm chung một mảnh nên mọi tổ hợp 9 ô đều có lời giải.
      expect(faceAfter(solveFace(target))).toEqual(target);
    }
  });
});
