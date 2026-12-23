import type { Express, Request } from "express";
import {
  COMMUNITY_POST_SEO,
  DEFAULT_SITE_URL,
  SITE_NAME,
  SHARE_IMAGE_ALT,
  SHARE_IMAGE_PATH,
  absoluteUrl,
  languageFromAcceptLanguage,
  resolveSeo,
  sitemapPaths,
  type SeoLanguage,
} from "../../shared/seo";
import { isFeedTag, normalizeFeedTag } from "../../shared/feed";

/**
 * Thẻ tiêu đề, mô tả và thẻ chia sẻ cho từng trang, chèn vào HTML trước khi gửi.
 * Facebook, Discord, Reddit và phần lớn bot tìm kiếm đọc thẻ trong HTML gốc chứ không chạy JavaScript,
 * nên mỗi đường dẫn phải có thẻ của riêng nó ngay từ máy chủ.
 */

/** Địa chỉ gốc của site, luôn có `/` ở cuối. Lấy từ VITE_SITE_URL (dùng chung với bản build client). */
export function configuredSiteUrl(env: NodeJS.ProcessEnv = process.env): string {
  for (const candidate of [env.VITE_SITE_URL, env.CFOP_APP_URL]) {
    const value = candidate?.trim();
    if (!value) continue;
    try {
      const url = new URL(value);
      if (url.protocol === "https:" || url.protocol === "http:") {
        return `${url.origin}/`;
      }
    } catch {
      // Giá trị không phải URL: thử biến kế tiếp.
    }
  }
  return DEFAULT_SITE_URL;
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeRegExp(value: string): string {
  return value.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
}

function setMeta(html: string, attribute: "name" | "property", key: string, value: string): string {
  const tag = `<meta ${attribute}="${key}" content="${escapeAttribute(value)}" />`;
  const pattern = new RegExp(`<meta ${attribute}="${escapeRegExp(key)}"[^>]*>`);
  return pattern.test(html) ? html.replace(pattern, () => tag) : html.replace("</head>", () => `    ${tag}\n  </head>`);
}

/** Tiêu đề, mô tả và ảnh riêng của một trang có nội dung người dùng (một bài, một hashtag). */
export type PageMetaOverride = { title: string; description: string; imagePath?: string };

export type PageMetaInput = {
  pathname: string;
  language: SeoLanguage;
  siteUrl: string;
  override?: PageMetaOverride | null;
};

export function renderPageMeta(template: string, { pathname, language, siteUrl, override }: PageMetaInput): string {
  const resolved = resolveSeo(pathname, language);
  const seo = override
    ? { ...resolved, title: `${override.title} · ${SITE_NAME}`, description: override.description, canonicalPath: pathname.replace(/\/+$/, "") || "/" }
    : resolved;
  const canonical = absoluteUrl(siteUrl, seo.canonicalPath);
  const image = absoluteUrl(siteUrl, override?.imagePath ?? SHARE_IMAGE_PATH);
  const imageAlt = override?.imagePath ? override.title : SHARE_IMAGE_ALT[language === "vi" ? 0 : 1];
  let html = template.replace(/<html lang="[^"]*"/, () => `<html lang="${language}"`);
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${escapeText(seo.title)}</title>`);
  html = html.replace(/<link rel="canonical"[^>]*>/, () => `<link rel="canonical" href="${escapeAttribute(canonical)}" />`);
  html = setMeta(html, "name", "description", seo.description);
  html = setMeta(html, "name", "robots", seo.index ? "index, follow" : "noindex, follow");
  html = setMeta(html, "property", "og:title", seo.title);
  html = setMeta(html, "property", "og:description", seo.description);
  html = setMeta(html, "property", "og:url", canonical);
  html = setMeta(html, "property", "og:image", image);
  html = setMeta(html, "property", "og:image:alt", imageAlt);
  html = setMeta(html, "property", "og:locale", language === "vi" ? "vi_VN" : "en_US");
  html = setMeta(html, "property", "og:locale:alternate", language === "vi" ? "en_US" : "vi_VN");
  html = setMeta(html, "name", "twitter:card", "summary_large_image");
  html = setMeta(html, "name", "twitter:title", seo.title);
  html = setMeta(html, "name", "twitter:description", seo.description);
  html = setMeta(html, "name", "twitter:image", image);
  html = setMeta(html, "name", "twitter:image:alt", imageAlt);
  return html;
}

/** Số chữ tối đa của lời nhắn đưa vào mô tả khi chia sẻ một bài. */
export const POST_DESCRIPTION_MAX = 200;

function words(pair: readonly [string, string], language: SeoLanguage) {
  return pair[language === "vi" ? 0 : 1];
}

export function postDescription(text: string, language: SeoLanguage): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (!flat) return words(COMMUNITY_POST_SEO.description, language);
  return flat.length > POST_DESCRIPTION_MAX ? `${flat.slice(0, POST_DESCRIPTION_MAX - 1).trimEnd()}…` : flat;
}

export type PublicPostSummary = { authorName: string; text: string; imageToken: string | null };

/**
 * Thẻ riêng cho đường dẫn một bài hay một hashtag. Bài chỉ lấy khi ai cũng đọc được (người xem là khách),
 * nên bài riêng tư hay trong nhóm kín vẫn chỉ có thẻ chung của trang Cộng đồng.
 */
export async function communityMeta(
  pathname: string,
  language: SeoLanguage,
  findPost: (postId: number) => Promise<PublicPostSummary | null>,
): Promise<PageMetaOverride | null> {
  const post = /^\/community\/p\/(\d{1,10})\/?$/.exec(pathname);
  if (post) {
    const summary = await findPost(Number(post[1]));
    if (!summary) return null;
    return {
      title: words(COMMUNITY_POST_SEO.title, language).replace("{name}", summary.authorName),
      description: postDescription(summary.text, language),
      imagePath: summary.imageToken ? `/api/feed-image/${summary.imageToken}` : undefined,
    };
  }
  const tag = /^\/community\/tag\/([^/]+)\/?$/.exec(pathname);
  if (tag) {
    let value: string;
    try {
      value = normalizeFeedTag(decodeURIComponent(tag[1]!));
    } catch {
      return null;
    }
    if (!isFeedTag(value)) return null;
    return {
      title: words(COMMUNITY_POST_SEO.tagTitle, language).replace("{tag}", value),
      description: words(COMMUNITY_POST_SEO.tagDescription, language).replace("{tag}", value),
    };
  }
  return null;
}

async function findPublicPost(postId: number): Promise<PublicPostSummary | null> {
  const { listFeedPosts } = await import("../db");
  const row = (await listFeedPosts({ kind: "post", viewerId: null, postId }, null, 1))[0];
  if (!row) return null;
  return { authorName: row.author.displayName, text: row.text, imageToken: row.images[0]?.token ?? null };
}

/** Trang HTML cho một request: chọn ngôn ngữ theo Accept-Language và ghép thẻ của đường dẫn. */
/**
 * Bot lấy thẻ xem trước của Facebook và Zalo không cho biết người chia sẻ dùng tiếng gì, mà người dùng web
 * chủ yếu chia sẻ trong cộng đồng tiếng Việt: trả thẻ tiếng Việt, trừ khi Facebook xin hẳn một ngôn ngữ khác.
 */
export function pageLanguage(headers: Request["headers"]): SeoLanguage {
  if (/facebookexternalhit|facebot|zalo/i.test(headers["user-agent"] ?? "")) {
    const asked = String(headers["x-facebook-locale"] ?? "");
    return asked && !/^vi/i.test(asked) ? "en" : "vi";
  }
  return languageFromAcceptLanguage(headers["accept-language"]);
}

export async function renderPageForRequest(template: string, req: Pick<Request, "path" | "headers">): Promise<string> {
  const language = pageLanguage(req.headers);
  let override: PageMetaOverride | null = null;
  if (req.path.startsWith("/community/")) {
    // Không đọc được cơ sở dữ liệu thì vẫn trả trang với thẻ chung, không để trang lỗi.
    override = await communityMeta(req.path, language, findPublicPost).catch(() => null);
  }
  return renderPageMeta(template, { pathname: req.path, language, siteUrl: configuredSiteUrl(), override });
}

export function robotsTxt(siteUrl: string): string {
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/",
    "Disallow: /_app/",
    "",
    `Sitemap: ${absoluteUrl(siteUrl, "/sitemap.xml")}`,
    "",
  ].join("\n");
}

export function sitemapXml(siteUrl: string): string {
  const urls = sitemapPaths()
    .map(path => `  <url><loc>${escapeText(absoluteUrl(siteUrl, path))}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function registerSeoRoutes(app: Express) {
  app.get("/robots.txt", (_req, res) => {
    res.set("Cache-Control", "public, max-age=3600").type("text/plain").send(robotsTxt(configuredSiteUrl()));
  });
  app.get("/sitemap.xml", (_req, res) => {
    res.set("Cache-Control", "public, max-age=3600").type("application/xml").send(sitemapXml(configuredSiteUrl()));
  });
}
