import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const srcRoot = path.resolve(import.meta.dirname, "..", "..");

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });

describe("the learn word pack", () => {
  it("stays out of the dictionary loaded on first open until the Learn page asks for it", async () => {
    const { words } = await import("./index");
    const { learnTrackWords } = await import("./learnTracks");
    const sample = Object.keys(learnTrackWords)[0];

    expect(sample in words).toBe(false);

    const { learnPackWords } = await import("./learnPack");

    expect(Object.keys(learnPackWords).filter(key => !(key in words))).toEqual([]);
  });

  it("is only read by the Learn page and the learn feature", async () => {
    const { learnPackWords } = await import("./learnPack");
    const keys = Object.keys(learnPackWords);
    const outside = sourceFiles(srcRoot).filter(file => {
      const relative = path.relative(srcRoot, file).split(path.sep).join("/");
      return !relative.startsWith("features/learn/") && !relative.startsWith("lib/i18n/") && relative !== "pages/Learn.tsx";
    });
    const misplaced = outside.flatMap(file => {
      const text = readFileSync(file, "utf8");
      return keys.filter(key => text.includes(`"${key}"`) || text.includes(`'${key}'`) || text.includes(`\`${key}\``)).map(key => `${key} @ ${path.relative(srcRoot, file)}`);
    });

    expect(misplaced).toEqual([]);
  });

  it("is loaded by the Learn page", () => {
    const page = readFileSync(path.join(srcRoot, "pages", "Learn.tsx"), "utf8");

    expect(page).toContain('import "@/lib/i18n/learnPack";');
  });
});
