import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = new URL("../client/src/", import.meta.url);
const offenders = (dir: URL): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.isDirectory()) return offenders(new URL(`${entry.name}/`, dir));
    const file = new URL(entry.name, dir);
    const name = file.href.slice(src.href.length);
    // Cộng đồng chưa chuyển.
    if (!/\.tsx?$/.test(name) || name.includes(".test.") || name === "lib/locale.ts" || name.startsWith("features/community/") || name === "pages/CommunityProfile.tsx") return [];
    // Hai chỗ này chọn giọng đọc, không phải định dạng.
    if (name === "components/common/SolveTimer.tsx" || name === "features/timer/lib/speech.ts") return [];
    return /"vi-VN" : "en-|"en-(US|GB)" : "vi-VN"|\.toLocale(Date|Time)?String\(|new Intl\.(DateTimeFormat|NumberFormat)\([^)]*localeOf/.test(readFileSync(file, "utf8")) ? [name] : [];
  });

describe("ngày giờ và số theo ngôn ngữ đang chọn", () => {
  it("lấy locale và bộ định dạng dùng lại từ lib/locale", () => {
    expect(offenders(src)).toEqual([]);
  });
});
