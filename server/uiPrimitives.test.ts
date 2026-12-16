import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const clientSrc = path.join(root, "client", "src");

const RAW_BUTTON_CLASS =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full";

const RAW_CONTROL_CLASS =
  "rounded-field border border-line bg-surface px-3.5 py-2.5";

const ALLOWED_FILES = new Set([
  "client/src/components/ui/DesignSystem.tsx",
]);

function sourceFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) sourceFiles(full, acc);
    else if (/\.tsx$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

function controlClasses(): { file: string; line: number; tag: string; cls: string }[] {
  const found: { file: string; line: number; tag: string; cls: string }[] = [];
  for (const file of sourceFiles(clientSrc)) {
    const source = readFileSync(file, "utf8");
    const pattern = /<(button|input|select|textarea)\b/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(source)) !== null) {
      const segment = source.slice(match.index, match.index + 600);
      const cls = segment.match(/className="([^"]*)"/);
      if (!cls) continue;
      found.push({
        file: path.relative(root, file),
        line: source.slice(0, match.index).split("\n").length,
        tag: match[1],
        cls: cls[1],
      });
    }
  }
  return found;
}

describe("giao diện dùng bộ thành phần dùng chung", () => {
  const controls = controlClasses();

  it("tìm được thẻ control để kiểm tra", () => {
    expect(controls.length).toBeGreaterThan(30);
  });

  it("không còn nút viết tay chuỗi class chuẩn", () => {
    const offenders: string[] = [];
    for (const item of controls) {
      if (item.tag !== "button") continue;
      if (ALLOWED_FILES.has(item.file)) continue;
      if (item.cls.includes(RAW_BUTTON_CLASS)) {
        offenders.push(`${item.file}:${item.line} <button>`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("không còn ô nhập viết tay chuỗi class chuẩn", () => {
    const offenders: string[] = [];
    for (const item of controls) {
      if (item.tag === "button") continue;
      if (ALLOWED_FILES.has(item.file)) continue;
      if (item.cls.includes(RAW_CONTROL_CLASS)) {
        offenders.push(`${item.file}:${item.line} <${item.tag}>`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("hộp bố cục chỉ mở qua nút Tùy chọn chung của trang", () => {
    const offenders = sourceFiles(clientSrc)
      .filter((file) => !/\.test\.tsx$/.test(file))
      .filter((file) => /import[^;]*\bLayoutSheet\b[^;]*from/.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(root, file))
      .filter((file) => file !== "client/src/components/common/PageOptions.tsx");
    expect(offenders).toEqual([]);
  });

  it("vòng xoay chờ và thanh tiến độ dùng thành phần chung", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(clientSrc)) {
      if (/\.test\.tsx$/.test(file)) continue;
      const rel = path.relative(root, file);
      if (rel === "client/src/components/ui/Spinner.tsx" || rel === "client/src/components/ui/ProgressBar.tsx") continue;
      const source = readFileSync(file, "utf8");
      if (/animate-spin/.test(source)) offenders.push(`${rel} animate-spin`);
      if (/role="progressbar"/.test(source)) offenders.push(`${rel} progressbar`);
    }
    expect(offenders).toEqual([]);
  });
});
