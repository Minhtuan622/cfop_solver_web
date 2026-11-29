import { describe, expect, it } from "vitest";
import { liveSolutionFrame, readMoves } from "./liveSolution";

describe("liveSolutionFrame", () => {
  it("thêm một nước vào cuối: chỉ nước đó xoay", () => {
    expect(liveSolutionFrame(["R", "U"], ["R", "U", "R'"])).toEqual({ setupMoves: ["R", "U"], animateMoves: ["R'"] });
  });
  it("dán nhiều nước: xoay lần lượt các nước mới", () => {
    expect(liveSolutionFrame([], ["R", "U", "F"])).toEqual({ setupMoves: [], animateMoves: ["R", "U", "F"] });
  });
  it("xoá nước hoặc sửa giữa chừng: nhảy thẳng, không hoạt ảnh", () => {
    expect(liveSolutionFrame(["R", "U", "F"], ["R", "U"])).toEqual({ setupMoves: ["R", "U"], animateMoves: [] });
    expect(liveSolutionFrame(["R", "U", "F"], ["R", "F", "F2"])).toEqual({ setupMoves: ["R", "F", "F2"], animateMoves: [] });
  });
  it("không đổi: giữ trạng thái, không xoay", () => {
    expect(liveSolutionFrame(["R"], ["R"])).toEqual({ setupMoves: ["R"], animateMoves: [] });
  });
});

describe("readMoves", () => {
  it("tách các nước, bỏ qua ký tự lạ", () => {
    expect(readMoves("R U2 F' Rw y")).toEqual(["R", "U2", "F'", "Rw", "y"]);
    expect(readMoves("")).toEqual([]);
  });

  it("nhận nước rộng viết thường (u r f d l b), kể cả có ' và 2", () => {
    expect(readMoves("r U r' u2 f' B l2 d b")).toEqual(["r", "U", "r'", "u2", "f'", "B", "l2", "d", "b"]);
    // Rw vẫn là một nước, không bị tách thành R và w.
    expect(readMoves("Rw' Uw2")).toEqual(["Rw'", "Uw2"]);
  });
});
