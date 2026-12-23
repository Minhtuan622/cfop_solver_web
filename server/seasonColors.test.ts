import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { contrastRatio } from "../client/src/lib/colorScale";
import { SEASONS } from "../client/src/lib/season";

const css = readFileSync(path.resolve(import.meta.dirname, "..", "client", "src", "styles", "seasonColors.css"), "utf8");

function tokens(season: string, mode: "light" | "dark"): Record<string, string> {
  const start = css.indexOf(`html[data-season="${season}"][data-theme="${mode}"],`);
  if (start < 0) throw new Error(`Thiếu bảng màu ${season} ${mode}.`);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  return Object.fromEntries(
    [...body.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6}) !important;/g)].map(entry => [entry[1], entry[2]])
  );
}

const SURFACES = ["canvas", "surface", "surface-2", "surface-3", "menu-hover"];
const TEXT = ["ink", "muted", "primary", "accent"];
const PAIRS = [
  ["on-primary", "primary"],
  ["primary", "primary-soft"],
  ["on-tile", "tile-red"],
  ["on-tile", "tile-green"],
  ["on-tile", "tile-blue"],
  ["on-tile-light", "tile-orange"],
  ["on-tile-light", "tile-yellow"],
  ["on-tile-light", "tile-white"],
  ["on-feature", "feature"],
] as const;

describe("màu theo dịp lễ", () => {
  for (const season of SEASONS) {
    it(`${season}: có đủ sáng tối và chữ đọc được`, () => {
      for (const mode of ["light", "dark"] as const) {
        const set = tokens(season, mode);
        const failing: string[] = [];
        const check = (text: string, background: string) => {
          if (!(contrastRatio(set[text], set[background]) >= 4.5)) failing.push(`${mode} ${text} trên ${background}`);
        };
        for (const background of SURFACES) for (const text of TEXT) check(text, background);
        for (const [text, background] of PAIRS) check(text, background);
        expect(failing).toEqual([]);
      }
    });
  }

  it("không đụng màu sticker khối và màu giai đoạn CFOP", () => {
    expect(css).not.toMatch(/--(sticker|phase|cube-body|cube-tile|cube-on)/);
  });

  it("lưới ô ở trang chủ giữ đúng màu khối gốc dưới mọi phong cách và dịp lễ", () => {
    const base = readFileSync(path.resolve(import.meta.dirname, "..", "client", "src", "index.css"), "utf8");
    const styles = readFileSync(path.resolve(import.meta.dirname, "..", "client", "src", "styles", "uiStyles.css"), "utf8");
    const nav = readFileSync(path.resolve(import.meta.dirname, "..", "client", "src", "components", "common", "CubeFaceNav.tsx"), "utf8");
    expect(nav).toContain("cfop-cube-tiles");
    expect(styles).not.toMatch(/--cube-(tile|on-tile)/);
    for (const name of ["tile-red", "tile-orange", "tile-green", "tile-blue", "tile-yellow", "tile-white", "on-tile", "on-tile-light"]) {
      const original = [...base.matchAll(new RegExp(`\\n  --${name}: (#[0-9a-f]{6});`, "g"))].map(match => match[1]);
      const cube = [...base.matchAll(new RegExp(`\\n  --cube-${name}: (#[0-9a-f]{6});`, "g"))].map(match => match[1]);
      expect(original).toHaveLength(2);
      expect(cube).toEqual(original);
      expect(base).toContain(`--${name}: var(--cube-${name});`);
    }
  });
});
