import { afterEach, describe, expect, it, vi } from "vitest";
import { resetWebGLSupportCache, supportsWebGL } from "./webglSupport";

describe("supportsWebGL", () => {
  afterEach(() => {
    resetWebGLSupportCache();
    vi.restoreAllMocks();
  });

  it("báo không có WebGL khi trình duyệt không tạo được ngữ cảnh", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    expect(supportsWebGL()).toBe(false);
  });

  it("báo có WebGL và trả ngữ cảnh thử lại", () => {
    const loseContext = vi.fn();
    const context = { getExtension: vi.fn(() => ({ loseContext })) };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
    expect(supportsWebGL()).toBe(true);
    expect(loseContext).toHaveBeenCalled();
  });

  it("nhớ kết quả, không tạo ngữ cảnh lần nữa", () => {
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    supportsWebGL();
    supportsWebGL();
    expect(getContext).toHaveBeenCalledTimes(3);
  });
});
