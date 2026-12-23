import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { communityMeta, configuredSiteUrl, postDescription, renderPageMeta, robotsTxt, sitemapXml, pageLanguage } from "./services/pageMeta";
import { ROUTE_SEO, languageFromAcceptLanguage } from "../shared/seo";

const template = fs.readFileSync(path.resolve("client/index.html"), "utf8");
const site = "https://example.test/";

function meta(html: string, attribute: string, key: string): string | undefined {
  const match = new RegExp(`<meta ${attribute}="${key}" content="([^"]*)"`).exec(html);
  return match?.[1];
}

describe("thẻ trang chèn từ máy chủ", () => {
  it("mỗi trang có tiêu đề, mô tả, canonical và ảnh chia sẻ tuyệt đối của riêng nó", () => {
    const html = renderPageMeta(template, { pathname: "/timer", language: "en", siteUrl: site });
    expect(html).toContain("<title>WCA-style Rubik's cube timer · CFOP Solver Studio</title>");
    expect(html).toContain('<html lang="en"');
    expect(html).toContain('<link rel="canonical" href="https://example.test/timer" />');
    expect(meta(html, "property", "og:url")).toBe("https://example.test/timer");
    expect(meta(html, "property", "og:image")).toBe("https://example.test/og.png");
    expect(meta(html, "name", "twitter:card")).toBe("summary_large_image");
    expect(meta(html, "name", "robots")).toBe("index, follow");
    expect(meta(html, "name", "description")).toContain("inspection");
    // Không trùng thẻ: mỗi thẻ chỉ xuất hiện một lần.
    expect(html.match(/<meta property="og:title"/g)).toHaveLength(1);
    expect(html.match(/<title>/g)).toHaveLength(1);
  });

  it("dùng tiếng Việt khi trình duyệt ưu tiên tiếng Việt", () => {
    expect(languageFromAcceptLanguage("vi-VN,vi;q=0.9,en;q=0.8")).toBe("vi");
    expect(languageFromAcceptLanguage("en-US,en;q=0.9,vi;q=0.5")).toBe("en");
    expect(languageFromAcceptLanguage(undefined)).toBe("en");
    const html = renderPageMeta(template, { pathname: "/timer", language: "vi", siteUrl: site });
    expect(html).toContain('<html lang="vi"');
    expect(html).toContain("<title>Bấm giờ Rubik kiểu WCA · CFOP Solver Studio</title>");
    expect(meta(html, "property", "og:locale")).toBe("vi_VN");
  });

  it("trang con dùng thẻ của trang cha nhưng canonical là chính nó, bỏ query", () => {
    const html = renderPageMeta(template, { pathname: "/wca/persons/2009ZEMD01/", language: "en", siteUrl: site });
    expect(html).toContain('<link rel="canonical" href="https://example.test/wca/persons/2009ZEMD01" />');
    expect(html).toContain("WCA competitions, results and records");
  });

  it("không cho lập chỉ mục trang riêng và trang không tồn tại", () => {
    for (const pathname of ["/history", "/rooms/ABCD", "/khong-co-trang-nay"]) {
      const html = renderPageMeta(template, { pathname, language: "en", siteUrl: site });
      expect(meta(html, "name", "robots"), pathname).toBe("noindex, follow");
    }
  });

  it("thoát ký tự đặc biệt trong nội dung thẻ", () => {
    const html = renderPageMeta(template, { pathname: '/"><script>', language: "en", siteUrl: site });
    expect(html).not.toContain('"><script>');
  });

  it("index.html không còn đánh giá sao hay tài khoản mạng xã hội bịa", () => {
    expect(template).not.toContain("aggregateRating");
    expect(template).not.toContain("sameAs");
    expect(template).not.toContain("SearchAction");
  });
});

describe("robots.txt và sitemap.xml", () => {
  it("robots.txt chặn API và chỉ tới sitemap", () => {
    const text = robotsTxt(site);
    expect(text).toContain("Disallow: /api/");
    expect(text).toContain("Sitemap: https://example.test/sitemap.xml");
  });

  it("sitemap chỉ có trang công khai", () => {
    const xml = sitemapXml(site);
    expect(xml).toContain("<loc>https://example.test/</loc>");
    expect(xml).toContain("<loc>https://example.test/timer</loc>");
    expect(xml).toContain("<loc>https://example.test/privacy</loc>");
    expect(xml).not.toContain("/history");
    expect(xml).not.toContain("/settings");
    expect(xml.match(/<url>/g)).toHaveLength(ROUTE_SEO.filter(route => route.index).length);
  });

  it("đọc địa chỉ site từ biến môi trường, bỏ phần đường dẫn", () => {
    expect(configuredSiteUrl({ VITE_SITE_URL: "https://a.test/x" } as NodeJS.ProcessEnv)).toBe("https://a.test/");
    expect(configuredSiteUrl({ VITE_SITE_URL: "khong-phai-url", CFOP_APP_URL: "https://b.test" } as NodeJS.ProcessEnv)).toBe("https://b.test/");
    expect(configuredSiteUrl({} as NodeJS.ProcessEnv)).toBe("https://cfopsolver.up.railway.app/");
  });
});

describe("thẻ chia sẻ cho bài và hashtag", () => {
  const find = async (postId: number) =>
    postId === 7 ? { authorName: "Trần Gia Huy", text: "Cuối cùng cũng sub 9!\n#3x3OH", imageToken: "abc123" } : null;

  it("bài công khai có tiêu đề theo người đăng, mô tả là lời nhắn và ảnh đầu tiên", async () => {
    const override = await communityMeta("/community/p/7", "vi", find);
    expect(override).toEqual({ title: "Bài của Trần Gia Huy", description: "Cuối cùng cũng sub 9! #3x3OH", imagePath: "/api/feed-image/abc123" });
    const html = renderPageMeta(template, { pathname: "/community/p/7", language: "vi", siteUrl: site, override });
    expect(html).toContain("<title>Bài của Trần Gia Huy · CFOP Solver Studio</title>");
    expect(meta(html, "property", "og:image")).toBe("https://example.test/api/feed-image/abc123");
    expect(meta(html, "property", "og:url")).toBe("https://example.test/community/p/7");
    expect(meta(html, "name", "robots")).toBe("noindex, follow");
  });

  it("bài không xem được thì giữ thẻ chung của trang Cộng đồng", async () => {
    await expect(communityMeta("/community/p/8", "en", find)).resolves.toBeNull();
    const html = renderPageMeta(template, { pathname: "/community/p/8", language: "en", siteUrl: site, override: null });
    expect(html).toContain("<title>Community · CFOP Solver Studio</title>");
  });

  it("trang hashtag có tiêu đề riêng, bỏ qua hashtag không hợp lệ", async () => {
    await expect(communityMeta("/community/tag/3x3OH", "en", find)).resolves.toMatchObject({ title: "#3x3oh" });
    await expect(communityMeta("/community/tag/%E0%A4", "en", find)).resolves.toBeNull();
    await expect(communityMeta("/community/tag/a", "en", find)).resolves.toBeNull();
  });

  it("mô tả cắt bớt lời nhắn dài và có câu thay thế khi bài không có chữ", () => {
    expect(postDescription("", "en")).toContain("CFOP Solver Studio community");
    const long = postDescription("x".repeat(500), "vi");
    expect(long.length).toBe(200);
    expect(long.endsWith("…")).toBe(true);
  });
});

describe("preview language for Facebook and Zalo", () => {
  it("is Vietnamese unless Facebook asks for another language", () => {
    expect(pageLanguage({ "user-agent": "facebookexternalhit/1.1", "accept-language": "en-US" })).toBe("vi");
    expect(pageLanguage({ "user-agent": "Zalo" })).toBe("vi");
    expect(pageLanguage({ "user-agent": "facebookexternalhit/1.1", "x-facebook-locale": "en_US" })).toBe("en");
    expect(pageLanguage({ "user-agent": "Mozilla/5.0", "accept-language": "en-US" })).toBe("en");
  });
});
