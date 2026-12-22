import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Người dùng cầm U trắng, F xanh khi scramble: mọi khối dựng từ nước scramble phải vẽ như vậy.
const FILES = [
  "pages/Play.tsx",
  "features/play/components/PlayPatternDetail.tsx",
  "features/play/components/PlayPatternsPanel.tsx",
  "features/timer/components/FmcPanel.tsx",
  "features/bld/components/BldMemoPractice.tsx",
];

describe("khối 2D và 3D ở màn scramble", () => {
  it.each(FILES)("%s vẽ U trắng", file => {
    const source = readFileSync(new URL(`../client/src/${file}`, import.meta.url), "utf8");
    const drawings = source.match(/<(Cube3DGuide|CubeNet)\b[^\n]*(\n\s+whiteTop)?/g) ?? [];
    expect(drawings.length).toBeGreaterThan(0);
    for (const drawing of drawings) expect(drawing).toContain("whiteTop");
  });
});
