// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { rememberWcaReturnPath, takeWcaReturnPath } from "./wcaReturnPath";

describe("wcaReturnPath", () => {
  afterEach(() => sessionStorage.clear());

  it("trả lại trang đang đứng đúng một lần", () => {
    window.history.pushState({}, "", "/rooms/ABC123");
    rememberWcaReturnPath();
    expect(takeWcaReturnPath()).toBe("/rooms/ABC123");
    expect(takeWcaReturnPath()).toBeNull();
  });

  it("bỏ qua đường dẫn ra ngoài và trang Hồ sơ", () => {
    for (const path of ["//evil.test", "/\\evil.test", "https://evil.test", "/profile"]) {
      sessionStorage.setItem("cfop-wca-return", path);
      expect(takeWcaReturnPath()).toBeNull();
    }
  });
});
