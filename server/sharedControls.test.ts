import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../client/src");

/** Cộng đồng đang do nơi khác sửa nên chưa đưa vào luật này. */
const sources = readdirSync(root, { recursive: true, encoding: "utf8" })
  .map(path => path.replaceAll("\\", "/"))
  .filter(path => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path) && !path.startsWith("features/community/"));

const offenders = (pattern: RegExp, home: string[]) =>
  sources.filter(path => !home.includes(path) && pattern.test(readFileSync(join(root, path), "utf8")));

describe("shared controls", () => {
  it("copies text through copyText", () => {
    expect(offenders(/clipboard\??\.writeText/, ["lib/copyText.ts"])).toEqual([]);
  });

  it("downloads files through browserDownload", () => {
    expect(offenders(/\.download = /, ["lib/browserDownload.ts"])).toEqual([]);
  });

  it("picks files through FilePicker", () => {
    expect(offenders(/<input[^>]*type="file"|^\s*type="file"/m, ["components/common/FilePicker.tsx"])).toEqual([]);
  });

  it("draws on/off switches with SwitchTrack", () => {
    // Nơi nào tự xưng là công tắc thì phải vẽ bằng hình chung.
    const missing = sources.filter(path => {
      const text = readFileSync(join(root, path), "utf8");
      return /role="switch"/.test(text) && !text.includes("<SwitchTrack");
    });
    expect(missing).toEqual([]);
  });
});
