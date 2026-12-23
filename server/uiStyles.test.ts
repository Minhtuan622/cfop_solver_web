import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { STYLE_PALETTES, UI_STYLES, parseUiStyleRecord } from "../client/src/lib/uiStyle";

const root = path.resolve(import.meta.dirname, "..");
const css = readFileSync(path.join(root, "client", "src", "styles", "uiStyles.css"), "utf8");

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`Không tìm thấy khối ${selector}.`);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  return Object.fromEntries(
    [...body.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/gi)].map(entry => [entry[1], entry[2].trim()])
  );
}

const styled = UI_STYLES.filter(style => style !== "paper");

describe("phong cách giao diện", () => {
  for (const style of styled) {
    it(`${style}: bảng số trong uiStyle.ts khớp CSS, sáng và tối khai báo cùng bộ token`, () => {
      const light = block(`[data-style="${style}"][data-theme="light"]`);
      const dark = block(`[data-style="${style}"][data-theme="dark"]`);
      expect(Object.keys(dark).sort()).toEqual(Object.keys(light).sort());
      for (const [mode, tokens] of [["light", light], ["dark", dark]] as const) {
        const { primary, accent, surfaces } = STYLE_PALETTES[style][mode];
        expect(tokens.primary).toBe(primary);
        expect(tokens.accent).toBe(accent);
        for (const [name, value] of Object.entries(surfaces)) expect(tokens[name]).toBe(value);
      }
    });
  }

  it("script chống nháy trong index.html nhận đủ các phong cách", () => {
    const html = readFileSync(path.join(root, "client", "index.html"), "utf8");
    expect(html).toContain('"cfop-ui-style"');
    expect(html).toContain(`/^(${styled.join("|")})$/`);
  });

  it("giá trị lưu hỏng hay lạ thì về giấy ấm", () => {
    expect(parseUiStyleRecord(null)).toEqual({ style: "paper", updatedAt: 0 });
    expect(parseUiStyleRecord({ style: "vaporwave", updatedAt: 5 })).toEqual({ style: "paper", updatedAt: 0 });
    expect(parseUiStyleRecord({ style: "neon", updatedAt: -1 })).toEqual({ style: "neon", updatedAt: 0 });
  });
});
