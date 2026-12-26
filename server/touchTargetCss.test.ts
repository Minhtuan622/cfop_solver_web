import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../client/src/index.css", import.meta.url), "utf8");

describe("coarse-pointer touch target baseline", () => {
  it("uses a base-layer height floor so a larger min-h utility can win", () => {
    const base = css.match(/@layer base\s*\{\s*@media \(pointer: coarse\)\s*\{([^}]+)\}\s*\}/)?.[1];
    expect(base).toContain("min-height: 44px");
    for (const selector of ["button", '[role="button"]', '[role="tab"]', '[role="menuitem"]', "summary", "textarea", "select", 'input:not([type="checkbox"])', 'a[class*="rounded-"]']) {
      expect(base).toContain(selector);
    }
    // Shared primitive must not impose a later coarse:min-h-11, otherwise
    // min-h-12 still loses in the utilities layer.
    for (const path of ["Button.tsx", "StudioButtons.tsx"]) {
      const source = readFileSync(new URL(`../client/src/components/ui/${path}`, import.meta.url), "utf8");
      expect(source).not.toContain("coarse:min-h-11");
    }
  });

  it("preserves width, input font-size, focus and gesture behavior without scaling the touch target", () => {
    expect(css).toMatch(/button,\s*\[role="button"\],\s*\[role="tab"\]\s*\{\s*min-width: 44px;/);
    expect(css).toContain("font-size: max(16px, 1em)");
    expect(css).toContain("touch-action: manipulation");
    expect(css).toMatch(/:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--primary\)/);
    expect(css).not.toMatch(/:active[^{}]*\{[^{}]*transform:\s*scale\(/);
    expect(css).toContain("-webkit-tap-highlight-color: color-mix(in srgb, var(--ink) 24%, transparent)");
  });
});
