import type { Language } from "@/contexts/LanguageContext";

/** Locale dùng để hiện ngày, giờ và số theo ngôn ngữ đang chọn (không theo máy). */
export const localeOf = (language: Language): "vi-VN" | "en-US" => (language === "vi" ? "vi-VN" : "en-US");
