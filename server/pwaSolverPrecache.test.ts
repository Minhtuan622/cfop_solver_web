import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { PWA_PRECACHE_GLOBS } from "../vite.config";

it("Workbox precaches the hashed local solver binary and worker, not arbitrary WASM", async () => {
  const require = createRequire(import.meta.url);
  // Use the exact Workbox version used by Vite PWA (its dependency).
  const { getManifest } = createRequire(require.resolve("vite-plugin-pwa"))("workbox-build");
  const dir = mkdtempSync(path.join(tmpdir(), "cfop-pwa-precache-"));
  try {
    mkdirSync(path.join(dir, "assets"));
    for (const file of ["index.html", "assets/app-A1.js", "assets/solverWorker-A1.js", "assets/solver_wasm_bg-A1.wasm", "assets/unrelated-A1.wasm"]) {
      writeFileSync(path.join(dir, file), file);
    }
    const manifest = await getManifest({ globDirectory: dir, globPatterns: PWA_PRECACHE_GLOBS, maximumFileSizeToCacheInBytes: 6 * 1024 * 1024 });
    expect(manifest.warnings).toEqual([]);
    expect(manifest.manifestEntries.map((entry: { url: string }) => entry.url).sort()).toEqual([
      "assets/app-A1.js", "assets/solverWorker-A1.js", "assets/solver_wasm_bg-A1.wasm", "index.html",
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
