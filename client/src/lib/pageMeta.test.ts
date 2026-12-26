import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyPageMeta } from "./pageMeta";

describe("applyPageMeta", () => {
  beforeEach(() => {
    document.head.innerHTML = `
      <meta name="description" content="" />
      <meta name="robots" content="index, follow" />
      <link rel="canonical" href="" />
      <meta property="og:title" content="" />
      <meta property="og:description" content="" />
      <meta property="og:url" content="" />`;
  });

  afterEach(() => {
    document.head.innerHTML = "";
  });

  it("đặt tiêu đề, mô tả và canonical theo trang và ngôn ngữ", () => {
    applyPageMeta("/timer", "en");
    expect(document.title).toBe("WCA-style Rubik's cube timer · CFOP Solver Studio");
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toMatch(/\/timer$/);
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content")).toContain("inspection");

    applyPageMeta("/timer", "vi");
    expect(document.title).toBe("Bấm giờ Rubik kiểu WCA · CFOP Solver Studio");
  });

  it("không cho lập chỉ mục trang riêng của người dùng", () => {
    for (const path of ["/history", "/coach"]) {
      applyPageMeta(path, "vi");
      expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex, follow");
    }
  });
});
