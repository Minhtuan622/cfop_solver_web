import { describe, expect, it } from "vitest";
import { MAX_READ_WIDTH, readSize } from "./autoRead";

describe("readSize", () => {
  it("thu nhỏ khung lớn về chiều rộng tối đa và giữ tỉ lệ", () => {
    expect(readSize(1920, 1080)).toEqual({ width: MAX_READ_WIDTH, height: 360 });
  });
  it("giữ nguyên khung nhỏ hơn mức tối đa", () => {
    expect(readSize(320, 240)).toEqual({ width: 320, height: 240 });
  });
});
