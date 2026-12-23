import { z } from "zod";
import {
  DERIVED_TOKEN_NAMES,
  deriveTokens,
  isHexColor,
  normalizeHex,
  type DerivedTokens,
  type ThemeMode,
} from "./colorScale";
import { STYLE_PALETTES, type UiStyle } from "./uiStyle";

export const THEME_COLORS_STORAGE_KEY = "cfop-theme-colors";
const STORAGE_VERSION = 1;

export type ColorPreset = {
  id: string;
  primary: string;
  accent: string;
};

// "default" keeps the stock palette from index.css untouched.
export const DEFAULT_COLOR_PRESET_ID = "default";
export const CUSTOM_COLOR_PRESET_ID = "custom";

export const COLOR_PRESETS: readonly ColorPreset[] = [
  { id: DEFAULT_COLOR_PRESET_ID, primary: "#b5361f", accent: "#2f5cb8" },
  { id: "indigo", primary: "#4f46e5", accent: "#0891b2" },
  { id: "violet", primary: "#7c3aed", accent: "#db2777" },
  { id: "rose", primary: "#e11d48", accent: "#7c3aed" },
  { id: "amber", primary: "#d97706", accent: "#0f766e" },
  { id: "graphite", primary: "#475569", accent: "#0369a1" },
];

export type ThemeColors = {
  preset: string;
  primary: string;
  accent: string;
};

export const DEFAULT_THEME_COLORS: ThemeColors = {
  preset: DEFAULT_COLOR_PRESET_ID,
  primary: COLOR_PRESETS[0].primary,
  accent: COLOR_PRESETS[0].accent,
};

const storedSchema = z.object({
  v: z.literal(STORAGE_VERSION),
  preset: z.string(),
  primary: z.string().refine(isHexColor),
  accent: z.string().refine(isHexColor),
});

export function isDefaultColors(colors: ThemeColors): boolean {
  return colors.preset === DEFAULT_COLOR_PRESET_ID;
}

export function presetColors(id: string): ThemeColors | null {
  const preset = COLOR_PRESETS.find(item => item.id === id);
  return preset ? { preset: preset.id, primary: preset.primary, accent: preset.accent } : null;
}

export function customColors(primary: string, accent: string): ThemeColors | null {
  const nextPrimary = normalizeHex(primary);
  const nextAccent = normalizeHex(accent);
  if (!nextPrimary || !nextAccent) return null;
  return { preset: CUSTOM_COLOR_PRESET_ID, primary: nextPrimary, accent: nextAccent };
}

export function parseThemeColors(value: unknown): ThemeColors {
  const parsed = storedSchema.safeParse(value);
  if (!parsed.success) return DEFAULT_THEME_COLORS;
  const { preset, primary, accent } = parsed.data;
  const known = presetColors(preset);
  if (known) return known;
  return { preset: CUSTOM_COLOR_PRESET_ID, primary: primary.toLowerCase(), accent: accent.toLowerCase() };
}

export function readThemeColors(): ThemeColors {
  try {
    const raw = window.localStorage.getItem(THEME_COLORS_STORAGE_KEY);
    return raw ? parseThemeColors(JSON.parse(raw)) : DEFAULT_THEME_COLORS;
  } catch {
    return DEFAULT_THEME_COLORS;
  }
}

// The computed tokens are stored next to the seeds only so the inline script in
// index.html can paint them before the bundle loads. The app recomputes them
// from the seeds on every read and never trusts the stored copy.
export function saveThemeColors(colors: ThemeColors, style: UiStyle = "paper"): void {
  try {
    if (isDefaultColors(colors)) {
      window.localStorage.removeItem(THEME_COLORS_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(
      THEME_COLORS_STORAGE_KEY,
      JSON.stringify({
        v: STORAGE_VERSION,
        ...colors,
        tokens: {
          light: tokensFor(colors, "light", style),
          dark: tokensFor(colors, "dark", style),
        },
      })
    );
  } catch {
  }
}

function tokensFor(colors: ThemeColors, mode: ThemeMode, style: UiStyle): DerivedTokens {
  const surfaces = style === "paper" ? undefined : STYLE_PALETTES[style][mode].surfaces;
  return deriveTokens(colors.primary, colors.accent, mode, surfaces);
}

/** Màu chủ đạo và nhấn mà phong cách đang dùng khi người dùng chưa chọn màu riêng. */
export function styleColors(style: UiStyle, mode: ThemeMode): { primary: string; accent: string } {
  if (style === "paper") return { primary: DEFAULT_THEME_COLORS.primary, accent: DEFAULT_THEME_COLORS.accent };
  const { primary, accent } = STYLE_PALETTES[style][mode];
  return { primary, accent };
}

export function themeColorTokens(colors: ThemeColors, mode: ThemeMode, style: UiStyle = "paper"): DerivedTokens | null {
  return isDefaultColors(colors) ? null : tokensFor(colors, mode, style);
}

export function applyThemeColors(colors: ThemeColors, mode: ThemeMode, style: UiStyle = "paper"): void {
  const root = document.documentElement;
  for (const name of DERIVED_TOKEN_NAMES) root.style.removeProperty(`--${name}`);
  const tokens = themeColorTokens(colors, mode, style);
  if (tokens) {
    for (const name of DERIVED_TOKEN_NAMES) root.style.setProperty(`--${name}`, tokens[name]);
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", tokens?.primary ?? styleColors(style, mode).primary);
}
