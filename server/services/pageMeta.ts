import type { Express, Request } from "express";
import {
  DEFAULT_SITE_URL,
  SHARE_IMAGE_ALT,
  SHARE_IMAGE_PATH,
  absoluteUrl,
  languageFromAcceptLanguage,
  resolveSeo,
  sitemapPaths,
  type SeoLanguage,
} from "../../shared/seo";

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

export type PageMetaInput = {
  pathname: string;
  language: SeoLanguage;
  siteUrl: string;
};

export function renderPageMeta(template: string, { pathname, language, siteUrl }: PageMetaInput): string {
  const seo = resolveSeo(pathname, language);
  const canonical = absoluteUrl(siteUrl, seo.canonicalPath);
  const image = absoluteUrl(siteUrl, SHARE_IMAGE_PATH);
  const imageAlt = SHARE_IMAGE_ALT[language === "vi" ? 0 : 1];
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

/** Trang HTML cho một request: chọn ngôn ngữ theo Accept-Language và ghép thẻ của đường dẫn. */
export function renderPageForRequest(template: string, req: Pick<Request, "path" | "headers">): string {
  return renderPageMeta(template, {
    pathname: req.path,
    language: languageFromAcceptLanguage(req.headers["accept-language"]),
    siteUrl: configuredSiteUrl(),
  });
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
