import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = new URL("../client/src/", import.meta.url);
const offenders = (dir: URL): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.isDirectory()) return offenders(new URL(`${entry.name}/`, dir));
    const file = new URL(entry.name, dir);
    if (!/\.tsx?$/.test(entry.name) || entry.name.includes(".test.")) return [];
    // Ô sửa thời gian nhận số thô, không phải chữ để đọc.
    if (/useSolveEditor|useTimerSolveEditor|historyView|TimerRecentPanel|WeakCasesCard/.test(entry.name)) return [];
    return /(ms|Ms|gap|delta\)) \/ 1000\)\.toFixed\(2\)/.test(readFileSync(file, "utf8")) ? [file.href.slice(src.href.length)] : [];
  });

describe("thời gian giải hiện một kiểu", () => {
  it("dùng formatSeconds hoặc formatShortSolveTime thay vì tự chia 1000 rồi toFixed", () => {
    expect(offenders(src)).toEqual([]);
  });
});
