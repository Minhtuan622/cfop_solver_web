import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { PWA_HASHED_ASSET_URLS, PWA_PRECACHE_GLOBS, PWA_WORKER_ACTIVATION } from "../vite.config";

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
    const manifest = await getManifest({ globDirectory: dir, globPatterns: PWA_PRECACHE_GLOBS, dontCacheBustURLsMatching: PWA_HASHED_ASSET_URLS, maximumFileSizeToCacheInBytes: 6 * 1024 * 1024 });
    expect(manifest.warnings).toEqual([]);
    expect(manifest.manifestEntries.map((entry: { url: string }) => entry.url).sort()).toEqual([
      "assets/app-A1.js", "assets/solverWorker-A1.js", "assets/solver_wasm_bg-A1.wasm", "index.html",
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});


it("revisions the stable Cubing worker alias across deploys without re-revisioning hashed assets", async () => {
  const require = createRequire(import.meta.url);
  const { getManifest } = createRequire(require.resolve("vite-plugin-pwa"))("workbox-build");
  const dir = mkdtempSync(path.join(tmpdir(), "cfop-pwa-worker-alias-"));
  const alias = "assets/search-worker-entry.js";
  const worker = "assets/search-worker-entry-w3-ABC12345.js";
  const solver = "assets/solver_wasm_bg-DEF67890.wasm";
  try {
    mkdirSync(path.join(dir, "assets"));
    writeFileSync(path.join(dir, alias), 'import "./chunk-old-hash.js";');
    writeFileSync(path.join(dir, worker), "worker");
    writeFileSync(path.join(dir, solver), "wasm");
    const manifest = async () => (await getManifest({
      globDirectory: dir,
      globPatterns: PWA_PRECACHE_GLOBS,
      dontCacheBustURLsMatching: PWA_HASHED_ASSET_URLS,
      maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
    })).manifestEntries as Array<{ url: string; revision: string | null }>;
    const first = await manifest();
    const oldRevision = first.find(entry => entry.url === alias)?.revision;
    expect(oldRevision).toMatch(/^[\da-f]{32}$/);
    expect(first.find(entry => entry.url === worker)?.revision).toBeNull();
    expect(first.find(entry => entry.url === solver)?.revision).toBeNull();
    // The import hash changes when the worker implementation changes, while
    // Cubing continues to resolve the exact same stable alias URL.
    writeFileSync(path.join(dir, alias), 'import "./chunk-new-hash.js";');
    const second = await manifest();
    const newRevision = second.find(entry => entry.url === alias)?.revision;
    expect(newRevision).toMatch(/^[\da-f]{32}$/);
    expect(newRevision).not.toBe(oldRevision);
    expect(second.find(entry => entry.url === worker)?.revision).toBeNull();
    expect(second.find(entry => entry.url === solver)?.revision).toBeNull();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});


it("generates a service worker that activates without a SKIP_WAITING message or claiming uncontrolled pages", async () => {
  const require = createRequire(import.meta.url);
  const { generateSW } = createRequire(require.resolve("vite-plugin-pwa"))("workbox-build");
  const dir = mkdtempSync(path.join(tmpdir(), "cfop-pwa-activation-"));
  try {
    writeFileSync(path.join(dir, "index.html"), "<html>new shell</html>");
    const swDest = path.join(dir, "sw.js");
    await generateSW({ globDirectory: dir, globPatterns: ["index.html"], swDest, mode: "development",
      navigateFallback: "/index.html", ...PWA_WORKER_ACTIVATION });
    const generated = readFileSync(swDest, "utf8");
    expect(generated).toMatch(/self\.skipWaiting\(\)/);
    expect(generated).not.toContain("SKIP_WAITING");
    expect(generated).not.toMatch(/clientsClaim\s*\(/);
    expect(generated).toContain("index.html");
    expect(generated).toContain("createHandlerBoundToURL");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
