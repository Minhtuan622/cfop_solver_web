// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { adoptAccountData } from "./accountData";

const HISTORY = "cfop-solve-history-v1";
const FOCUS = "cfop-focus-set:oll";

describe("adoptAccountData", () => {
  beforeEach(() => localStorage.clear());

  it("nhận dữ liệu chưa thuộc tài khoản nào", () => {
    localStorage.setItem(HISTORY, "khách");
    expect(adoptAccountData(1)).toBe(false);
    expect(localStorage.getItem(HISTORY)).toBe("khách");
  });

  it("cất dữ liệu của tài khoản trước, không trộn sang tài khoản sau, và trả lại khi quay về", () => {
    adoptAccountData(1);
    localStorage.setItem(HISTORY, "của A");
    localStorage.setItem(FOCUS, "bộ của A");
    localStorage.setItem("cfop-theme", "dark");

    expect(adoptAccountData(2)).toBe(true);
    expect(localStorage.getItem(HISTORY)).toBeNull();
    expect(localStorage.getItem(FOCUS)).toBeNull();
    expect(localStorage.getItem("cfop-theme")).toBe("dark");
    localStorage.setItem(HISTORY, "của B");

    expect(adoptAccountData(1)).toBe(true);
    expect(localStorage.getItem(HISTORY)).toBe("của A");
    expect(localStorage.getItem(FOCUS)).toBe("bộ của A");
    adoptAccountData(2);
    expect(localStorage.getItem(HISTORY)).toBe("của B");
  });
});
