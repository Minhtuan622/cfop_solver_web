import { useEffect } from "react";
import { useLocation } from "wouter";
import { DEFAULT_SITE_URL, SITE_NAME, absoluteUrl, resolveSeo, type SeoLanguage } from "@shared/seo";
import { NOT_FOUND_TITLE, taskTitle } from "./taskTitles";

/** Địa chỉ gốc của site lúc build (VITE_SITE_URL), luôn có `/` ở cuối. */
export function siteUrl(): string {
  const configured = import.meta.env.VITE_SITE_URL as string | undefined;
  try {
    return configured ? `${new URL(configured).origin}/` : DEFAULT_SITE_URL;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

function setContent(selector: string, attribute: "content" | "href", value: string) {
  document.head.querySelector(selector)?.setAttribute(attribute, value);
}

/** Ghi tiêu đề, mô tả, canonical và robots của trang đang mở vào <head>. */
export function applyPageMeta(pathname: string, language: SeoLanguage) {
  const seo = resolveSeo(pathname, language);
  const canonical = absoluteUrl(siteUrl(), seo.canonicalPath);
  const task = taskTitle(pathname, language) ?? (seo.known ? null : NOT_FOUND_TITLE[language]);
  document.title = task ? `${task} · ${SITE_NAME}` : seo.title;
  setContent('meta[name="description"]', "content", seo.description);
  setContent('meta[name="robots"]', "content", seo.index ? "index, follow" : "noindex, follow");
  setContent('link[rel="canonical"]', "href", canonical);
  setContent('meta[property="og:title"]', "content", seo.title);
  setContent('meta[property="og:description"]', "content", seo.description);
  setContent('meta[property="og:url"]', "content", canonical);
}

/** Cập nhật thẻ trang mỗi khi đổi đường dẫn hoặc đổi ngôn ngữ. */
export function usePageMeta(language: SeoLanguage) {
  const [location] = useLocation();
  useEffect(() => {
    applyPageMeta(location, language);
  }, [location, language]);
}
