import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  DEFAULT_THEME_COLORS,
  applyThemeColors,
  readThemeColors,
  saveThemeColors,
  type ThemeColors,
} from "@/lib/themeColors";
import { CFOP_CLOUD_APPLIED_EVENT, notifyCfopCloudStateChanged } from "@/lib/cloudSyncSignal";
import { applyUiStyle, readUiStyleRecord, saveUiStyleRecord, type UiStyle } from "@/lib/uiStyle";
import { DARK_SCHEME_QUERY, applyTheme, readTheme, resolveTheme, saveTheme, type ResolvedTheme, type Theme } from "@/lib/theme";

type ThemeContextValue = {
  theme: Theme;
  resolved: ResolvedTheme;
  setTheme: (theme: Theme) => void;
  colors: ThemeColors;
  setColors: (colors: ThemeColors) => void;
  resetColors: () => void;
  style: UiStyle;
  setStyle: (style: UiStyle) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => readTheme());
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolveTheme(readTheme()));

  const [colors, setColorsState] = useState<ThemeColors>(() => readThemeColors());

  const [style, setStyleState] = useState<UiStyle>(() => readUiStyleRecord().style);

  const setColors = useCallback((next: ThemeColors) => {
    saveThemeColors(next, readUiStyleRecord().style);
    setColorsState(next);
  }, []);

  const setStyle = useCallback((next: UiStyle) => {
    saveUiStyleRecord({ style: next, updatedAt: Date.now() });
    saveThemeColors(readThemeColors(), next);
    setStyleState(next);
    notifyCfopCloudStateChanged();
  }, []);

  // Đồng bộ tài khoản vừa ghi lựa chọn từ máy khác xuống: đọc lại.
  useEffect(() => {
    const reload = () => setStyleState(readUiStyleRecord().style);
    window.addEventListener(CFOP_CLOUD_APPLIED_EVENT, reload);
    return () => window.removeEventListener(CFOP_CLOUD_APPLIED_EVENT, reload);
  }, []);

  const resetColors = useCallback(() => setColors(DEFAULT_THEME_COLORS), [setColors]);

  useEffect(() => {
    applyUiStyle(style);
  }, [style]);

  useEffect(() => {
    applyThemeColors(colors, resolved, style);
  }, [colors, resolved, style]);

  const setTheme = useCallback((next: Theme) => {
    saveTheme(next);
    setThemeState(next);
    setResolved(applyTheme(next));
  }, []);

  useEffect(() => {
    setResolved(applyTheme(theme));
    if (theme !== "system" || typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(DARK_SCHEME_QUERY);
    const onSchemeChange = () => setResolved(applyTheme("system"));
    query.addEventListener("change", onSchemeChange);
    return () => query.removeEventListener("change", onSchemeChange);
  }, [theme]);

  const value = useMemo<ThemeContextValue>(() => ({ theme, resolved, setTheme, colors, setColors, resetColors, style, setStyle }),
    [colors, resetColors, resolved, setColors, setStyle, setTheme, style, theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside a <ThemeProvider>.");
  return context;
}
