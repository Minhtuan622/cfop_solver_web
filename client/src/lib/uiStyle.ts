/**
 * Phong cách giao diện (màu nền, chữ, độ bo góc), độc lập với sáng/tối. "paper" là giấy ấm mặc định ở
 * index.css; các phong cách khác khai báo ở styles/uiStyles.css. Bảng số dưới đây phải khớp với CSS đó
 * (server/uiStyles.test.ts kiểm).
 */
import { readStoredValue, writeStoredValue } from "./browserStorage";
import type { ThemeMode } from "./colorScale";

export const UI_STYLES = ["paper", "clean", "neon", "candy", "stackmat", "brutal", "sketch", "pixel", "blueprint", "editorial", "clay", "glass"] as const;
export type UiStyle = (typeof UI_STYLES)[number];
export type StyledUiStyle = Exclude<UiStyle, "paper">;

export const UI_STYLE_STORAGE_KEY = "cfop-ui-style";

/** Kèm mốc chọn để hai máy đồng bộ biết lựa chọn nào mới hơn. 0 là chưa chọn bao giờ. */
export type UiStyleRecord = { style: UiStyle; updatedAt: number };

export function isUiStyle(value: unknown): value is UiStyle {
  return typeof value === "string" && (UI_STYLES as readonly string[]).includes(value);
}

export function parseUiStyleRecord(value: unknown): UiStyleRecord {
  const raw = (value && typeof value === "object" ? value : {}) as Partial<UiStyleRecord>;
  if (!isUiStyle(raw.style)) return { style: "paper", updatedAt: 0 };
  const updatedAt = Number.isSafeInteger(raw.updatedAt) && (raw.updatedAt as number) > 0 ? (raw.updatedAt as number) : 0;
  return { style: raw.style, updatedAt };
}

export function readUiStyleRecord(): UiStyleRecord {
  try {
    return parseUiStyleRecord(JSON.parse(readStoredValue(UI_STYLE_STORAGE_KEY) ?? "null"));
  } catch {
    return { style: "paper", updatedAt: 0 };
  }
}

export function saveUiStyleRecord(record: UiStyleRecord): void {
  writeStoredValue(UI_STYLE_STORAGE_KEY, JSON.stringify(record));
}

const FONT_LOADERS: Record<StyledUiStyle, () => Promise<unknown>> = {
  clean: () => import("@fontsource-variable/inter/wght.css"),
  neon: () => import("@fontsource-variable/space-grotesk/wght.css"),
  candy: () => import("@fontsource-variable/nunito/wght.css"),
  stackmat: () => Promise.all([import("@fontsource-variable/jetbrains-mono/wght.css"), import("../styles/dseg.css")]),
  brutal: () => import("@fontsource-variable/archivo/wght.css"),
  sketch: () => import("@fontsource/patrick-hand/400.css"),
  pixel: () => import("@fontsource/vt323/400.css"),
  blueprint: () => Promise.all([import("@fontsource/ibm-plex-mono/400.css"), import("@fontsource/ibm-plex-mono/700.css")]),
  editorial: () => Promise.all([import("@fontsource-variable/playfair-display/wght.css"), import("@fontsource-variable/lora/wght.css")]),
  clay: () => import("@fontsource-variable/baloo-2/wght.css"),
  glass: () => import("@fontsource-variable/plus-jakarta-sans/wght.css"),
};

export function applyUiStyleFonts(style: UiStyle): void {
  if (style !== "paper") void FONT_LOADERS[style]().catch(() => undefined);
}

/** Giấy ấm không đặt data-style, nên giao diện mặc định y như trước. Font của phong cách tải khi cần. */
export function applyUiStyle(style: UiStyle): void {
  const root = document.documentElement;
  if (style === "paper") {
    delete root.dataset.style;
    return;
  }
  root.dataset.style = style;
  applyUiStyleFonts(style);
}

type StylePalette = {
  primary: string;
  accent: string;
  /** Các nền mà màu tự chọn phải đọc được. */
  surfaces: Record<"canvas" | "surface" | "surface-2" | "surface-3" | "menu-hover", string>;
};

const palette = (primary: string, accent: string, canvas: string, surface: string, surface2: string, surface3: string, hover: string): StylePalette => ({
  primary,
  accent,
  surfaces: { canvas, surface, "surface-2": surface2, "surface-3": surface3, "menu-hover": hover },
});

export const STYLE_PALETTES: Record<StyledUiStyle, Record<ThemeMode, StylePalette>> = {
  clean: {
    light: palette("#1d4ed8", "#0d6a83", "#f4f5f8", "#ffffff", "#e9ecf2", "#dbe0e9", "#eef0f5"),
    dark: palette("#7aa7ff", "#5fd0e0", "#0f1115", "#181b21", "#232731", "#303643", "#2c313c"),
  },
  neon: {
    light: palette("#6d28d9", "#a91553", "#eeedfb", "#ffffff", "#e2e0f8", "#d0ccf2", "#e8e6fa"),
    dark: palette("#22d3ee", "#f472b6", "#090b18", "#141732", "#1e2246", "#2a2f5c", "#262b54"),
  },
  candy: {
    light: palette("#ae1d52", "#623ece", "#ffeef5", "#ffffff", "#ffdce9", "#ffc6dc", "#ffe8f1"),
    dark: palette("#ff8fb6", "#b7a2ff", "#241528", "#321d38", "#432849", "#57355e", "#4d2f55"),
  },
  stackmat: {
    light: palette("#141b10", "#1e4a38", "#c6d0b4", "#d9e0c9", "#b7c2a3", "#a9b594", "#c9d2b6"),
    dark: palette("#d9f08f", "#8fd6a8", "#0d110b", "#171e13", "#232c1c", "#313d27", "#2c3723"),
  },
  brutal: {
    light: palette("#2438d8", "#a8115c", "#fdf1c9", "#ffffff", "#ffe27a", "#ffd23f", "#fff0b3"),
    dark: palette("#ffd23f", "#ff8ac4", "#141414", "#1f1f1f", "#2d2d2d", "#3b3b3b", "#353535"),
  },
  sketch: {
    light: palette("#1f4fa8", "#a92f27", "#fbf8ee", "#fffef8", "#f1ecda", "#e6dfc6", "#f4efdf"),
    dark: palette("#ffe27a", "#9fdcff", "#1d2b25", "#24352e", "#2e423a", "#3a5046", "#354b42"),
  },
  pixel: {
    light: palette("#5b21b6", "#0b5d52", "#d8dce8", "#f2f4fa", "#c9cee0", "#b9c0d6", "#dde1ee"),
    dark: palette("#7cf55a", "#ff7ad9", "#0c0c1f", "#17172f", "#232345", "#303060", "#2b2b52"),
  },
  blueprint: {
    light: palette("#0b55b0", "#9a4a00", "#f3f7fc", "#ffffff", "#e4edf8", "#d3e0f1", "#e9f0fa"),
    dark: palette("#ffffff", "#ffd27a", "#0c2f63", "#123a74", "#1a4785", "#235495", "#1f4d8c"),
  },
  editorial: {
    light: palette("#9e1b14", "#1f4a6e", "#f2ede1", "#fbf8f0", "#e9e2d2", "#ddd4bf", "#eee8d9"),
    dark: palette("#ff8a75", "#9cc3e6", "#121110", "#1b1a18", "#272521", "#34312c", "#2e2b27"),
  },
  clay: {
    light: palette("#6236c9", "#a5325c", "#e7e2fb", "#f6f3ff", "#e2dbfa", "#d3c9f6", "#ebe6fc"),
    dark: palette("#c3aaff", "#ffa8c5", "#201a38", "#2c2450", "#382e64", "#453979", "#40356f"),
  },
  glass: {
    light: palette("#155bc4", "#7b2fb5", "#e6f0fb", "#fbfdff", "#e3edf9", "#d2e0f3", "#eaf2fb"),
    dark: palette("#8cc4ff", "#d9a8ff", "#0a1022", "#151d36", "#202a49", "#2c385c", "#273255"),
  },
};
