import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));
const committed = join(root, "client", "public", "diagrams");
const generators = ["puzzle", "skewb", "four-by-four-parity", "five-by-five-l2e"];

describe("hình case vẽ sẵn khớp công thức đang hiện", () => {
  it.each(generators)(
    "chạy lại generate-%s-diagrams ra đúng file đã lưu",
    async name => {
      const out = mkdtempSync(join(tmpdir(), "diagrams-"));
      try {
        await promisify(execFile)(
          process.execPath,
          ["--import", "tsx", join(root, "scripts", `generate-${name}-diagrams.mts`)],
          { cwd: root, env: { ...process.env, DIAGRAM_OUT: out } },
        );
        const stale = readdirSync(out).flatMap(lane =>
          readdirSync(join(out, lane))
            .filter(file => readFileSync(join(out, lane, file), "utf8") !== readFileSync(join(committed, lane, file), "utf8"))
            .map(file => `${lane}/${file}`),
        );
        expect(readdirSync(out).length).toBeGreaterThan(0);
        expect(stale, `Chạy scripts/generate-${name}-diagrams.mts`).toEqual([]);
      } finally {
        rmSync(out, { recursive: true, force: true });
      }
    },
    120_000,
  );
});
