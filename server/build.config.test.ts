import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function buildScript(): string {
  const packageJson = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8")
  ) as { scripts: Record<string, string> };
  return packageJson.scripts.build;
}

describe("production build configuration", () => {
  it("builds against the WebAssembly solver package and fails early when it is missing", () => {
    const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { scripts: Record<string, string> };
    const build = buildScript();

    expect(packageJson.scripts["build:solver"]).toBe("node scripts/build-solver.mjs");
    expect(build.indexOf("scripts/ensure-solver.mjs")).toBeGreaterThanOrEqual(0);
    expect(build.indexOf("scripts/ensure-solver.mjs")).toBeLessThan(build.indexOf("tsc --noEmit"));
    expect(packageJson.scripts.dev).toContain("scripts/ensure-solver.mjs");
  });

  it("type-checks before bundling so a TypeScript error cannot reach production", () => {
    const build = buildScript();

    expect(build).toContain("tsc --noEmit");
    expect(build.indexOf("tsc --noEmit")).toBeLessThan(
      build.indexOf("vite.js build")
    );
    expect(build.indexOf("tsc --noEmit")).toBeLessThan(
      build.indexOf("esbuild server/_core/index.ts")
    );
  });

  it("keeps the other mandatory build steps", () => {
    const build = buildScript();

    expect(build).toContain("vite.js build");
    expect(build).toContain("esbuild server/_core/index.ts");
    expect(build).toContain("scripts/verify-solver-dist.mjs");
    expect(build.indexOf("scripts/verify-solver-dist.mjs")).toBeGreaterThan(
      build.indexOf("vite.js build")
    );
  });
});

describe("service worker cache for case diagrams", () => {
  const viteConfig = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
  const pushWorker = readFileSync(new URL("../client/public/push-sw.js", import.meta.url), "utf8");
  const countSvg = (dir: URL): number =>
    readdirSync(dir, { withFileTypes: true }).reduce(
      (total, entry) =>
        total + (entry.isDirectory() ? countSvg(new URL(`${entry.name}/`, dir)) : entry.name.endsWith(".svg") ? 1 : 0),
      0,
    );

  it("does not reuse the cache name that held the diagrams drawn before #261, and drops that cache", () => {
    const cacheName = viteConfig.match(/cacheName:\s*"(cfop-diagrams[^"]*)"/)?.[1];
    expect(cacheName).toBeDefined();
    expect(cacheName).not.toBe("cfop-diagrams");
    expect(pushWorker).toMatch(/OUTDATED_DIAGRAM_CACHES = \[[^\]]*"cfop-diagrams"/);
    expect(pushWorker).not.toContain(`"${cacheName}"`);
  });

  it("keeps room for every diagram in the app", () => {
    const block = viteConfig.slice(viteConfig.indexOf(`cacheName: "cfop-diagrams`));
    const maxEntries = Number(block.match(/maxEntries:\s*(\d+)/)?.[1]);
    expect(maxEntries).toBeGreaterThanOrEqual(countSvg(new URL("../client/public/diagrams/", import.meta.url)));
  });
});
