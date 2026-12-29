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
    expect(document.title).toBe("WCA-style Rubik's cube timer · Cubivance");
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toMatch(/\/timer$/);
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content")).toContain("inspection");

    applyPageMeta("/timer", "vi");
    expect(document.title).toBe("Bấm giờ Rubik kiểu WCA · Cubivance");
  });

  it("đặt tên tab theo việc đang làm mà vẫn giữ canonical và robots", () => {
    applyPageMeta("/learn/review", "vi");
    expect(document.title).toBe("Ôn công thức · Cubivance");
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toMatch(/\/learn\/review$/);
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("index, follow");

    applyPageMeta("/admin", "en");
    expect(document.title).toBe("Admin · Cubivance");
    applyPageMeta("/khong-co", "vi");
    expect(document.title).toBe("Không tìm thấy trang · Cubivance");
    applyPageMeta("/", "vi");
    expect(document.title).toMatch(/^Cubivance: /);
  });

  it("không cho lập chỉ mục trang riêng của người dùng", () => {
    for (const path of ["/history", "/coach"]) {
      applyPageMeta(path, "vi");
      expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex, follow");
    }
  });
});
