import { jsxLocPlugin } from "@builder.io/vite-plugin-jsx-loc";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import path from "node:path";
import { readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { buildSync } from "esbuild";
import { defineConfig, loadEnv, runnerImport, type Plugin } from "vite";
import { vitePluginManusRuntime } from "vite-plugin-manus-runtime";



function vitePluginOptionalAnalytics(
  endpoint?: string,
  websiteId?: string
): Plugin {
  return {
    name: "optional-analytics",
    transformIndexHtml(html) {
      const baseUrl = endpoint?.trim().replace(/\/$/, "");
      const id = websiteId?.trim();

      if (!baseUrl || !id) {
        return html;
      }

      return {
        html,
        tags: [
          {
            tag: "script",
            attrs: {
              defer: true,
              src: `${baseUrl}/umami`,
              "data-website-id": id,
            },
            injectTo: "body",
          },
        ],
      };
    },
  };
}

export function cubingWorkerAliasPlugin(): Plugin {
  return {
    name: "cfop-cubing-worker-alias",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const entry = Object.values(bundle).find(
          item =>
            item.type === "chunk" &&
            /^assets\/search-worker-entry-w\d+-[^/]+\.js$/.test(item.fileName)
        );
        if (!entry || entry.type !== "chunk") return;
        this.emitFile({
          type: "asset",
          fileName: "assets/search-worker-entry.js",
          source: entry.code,
        });
      },
    },
  };
}

/**
 * Mỗi ngôn ngữ một file chữ: người dùng chỉ tải ngôn ngữ đang xem, ngôn ngữ kia tải khi đổi.
 * Thay `lib/i18n/base.ts` trong bản build; nguồn vẫn viết từng cặp [Việt, Anh] như cũ.
 */
export function vitePluginWordsPerLanguage(): Plugin {
  const base = path.resolve(import.meta.dirname, "client", "src", "lib", "i18n", "base.ts");
  const languages = ["vi", "en"] as const;
  let words: Record<string, [string, string]> | undefined;
  const chunks: Partial<Record<(typeof languages)[number], string>> = {};
  return {
    name: "cfop-words-per-language",
    apply: "build",
    async load(id) {
      if (id === base) {
        const loaders = languages.map(language => `${language}: () => import("virtual:words-${language}")`);
        return `export const baseWords = {};\nexport const loaders = { ${loaders.join(", ")} };`;
      }
      const index = languages.findIndex(language => id === `\0words-${language}`);
      if (index < 0) return null;
      words ??= (await runnerImport<{ baseWords: Record<string, [string, string]> }>(base, { configFile: false })).module.baseWords;
      const table = Object.fromEntries(Object.entries(words).map(([key, pair]) => [key, pair[index]]));
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(table))});`;
    },
    resolveId(id) {
      return id.startsWith("virtual:words-") ? `\0${id.slice("virtual:".length)}` : null;
    },
    generateBundle(_options, bundle) {
      for (const item of Object.values(bundle)) {
        if (item.type !== "chunk") continue;
        const language = languages.find(value => item.facadeModuleId === `\0words-${value}`);
        if (language) chunks[language] = `/${item.fileName}`;
      }
    },
    // Trình duyệt tải bảng chữ song song với mã chính, khỏi chờ mã chính chạy rồi mới hỏi.
    transformIndexHtml: {
      order: "post",
      handler: () => [
        {
          tag: "script",
          injectTo: "head" as const,
          children: `(function(){var f=${JSON.stringify(chunks).replace(/</g, "\\u003c")},s;try{s=localStorage.getItem("cfop-language")}catch(e){}var l=f[s]?s:/^vi\\b/i.test(navigator.language||"")?"vi":"en",k=document.createElement("link");k.rel="modulepreload";k.crossOrigin="";k.href=f[l];document.head.appendChild(k)})()`,
        },
      ],
    },
  };
}

/** Gói `boot/season.ts` thành script nội tuyến trong <head>, dùng đúng lịch lễ của app. */
export function seasonBootPlugin(): Plugin {
  return {
    name: "cfop-season-boot",
    transformIndexHtml() {
      const [output] = buildSync({
        entryPoints: [path.resolve(import.meta.dirname, "client", "src", "boot", "season.ts")],
        bundle: true,
        format: "iife",
        minify: true,
        write: false,
      }).outputFiles;
      return [{ tag: "script", injectTo: "head" as const, children: output.text }];
    },
  };
}

export function siteUrlPlugin(): Plugin {
  const siteUrl =
    process.env.VITE_SITE_URL ?? environment.VITE_SITE_URL ?? "https://cfopsolver.up.railway.app/";
  const prefix = "https://cfop-solver.studio/";
  return {
    name: "cfop-site-url",
    transformIndexHtml(html: string) {
      return html.split(prefix).join(siteUrl);
    },
  };
}

const projectRoot = import.meta.dirname;
const environment = loadEnv(
  process.env.NODE_ENV === "production" ? "production" : "development",
  projectRoot,
  ""
);
const analyticsEndpoint =
  process.env.VITE_ANALYTICS_ENDPOINT ?? environment.VITE_ANALYTICS_ENDPOINT;
const analyticsWebsiteId =
  process.env.VITE_ANALYTICS_WEBSITE_ID ??
  environment.VITE_ANALYTICS_WEBSITE_ID;
const includeManusRuntime =
  process.env.NODE_ENV !== "production" ||
  process.env.MANUS_RUNTIME === "1" ||
  environment.MANUS_RUNTIME === "1";
// injectRegister:false bypasses Vite PWA's implicit autoUpdate activation
// defaults. Activate once the new precache is complete, even if an old tab
// remains open; do not claim uncontrolled pages or reload an in-memory solve.
export const PWA_WORKER_ACTIVATION = { skipWaiting: true, clientsClaim: false } as const;
export const PWA_PRECACHE_GLOBS = ["**/*.{js,css,html}", "assets/solver_wasm_bg-*.wasm"];
// Vite PWA defaults to treating every assets/ URL as content-hashed. The
// stable Cubing worker alias emitted above is the exception: it must get a
// Workbox content revision on each build, like index.html.
export const PWA_HASHED_ASSET_URLS = /^assets\/(?!search-worker-entry\.js$)/;

const plugins = [
  react(),
  tailwindcss(),
  jsxLocPlugin(),
  siteUrlPlugin(),
  seasonBootPlugin(),
  vitePluginWordsPerLanguage(),
  cubingWorkerAliasPlugin(),
  VitePWA({
    registerType: "autoUpdate",
    // Đăng ký trong client/src/lib/registerServiceWorker.ts để bắt được lỗi khi bị từ chối.
    injectRegister: false,
    includeAssets: ["icon.svg", "icon-maskable.svg", "apple-touch-icon.png"],
    manifest: {
      name: "CFOP Solver Studio",
      short_name: "CFOP Studio",
      description:
        "Giải Rubik CFOP: giải từng bước, bấm giờ, luyện tập và thi đấu",
      lang: "vi",
      start_url: "/",
      scope: "/",
      display: "standalone",
      orientation: "portrait",
      background_color: "#e9e1d4",
      theme_color: "#b5361f",
      share_target: {
        action: "/share-target",
        method: "POST",
        enctype: "multipart/form-data",
        params: {
          files: [{ name: "file", accept: ["application/json", ".json"] }],
        },
      },
      icons: [
        {
          src: "/icon.svg",
          sizes: "any",
          type: "image/svg+xml",
          purpose: "any",
        },
        {
          src: "/icon-maskable.svg",
          sizes: "any",
          type: "image/svg+xml",
          purpose: "maskable",
        },
        {
          src: "/icon-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "/icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "/icon-maskable-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
        {
          src: "/apple-touch-icon.png",
          sizes: "180x180",
          type: "image/png",
        },
      ],
    },
    workbox: {
      ...PWA_WORKER_ACTIVATION,
      // Precache the solver binary at PWA install time, without instantiating the worker.
      globPatterns: PWA_PRECACHE_GLOBS,
      dontCacheBustURLsMatching: PWA_HASHED_ASSET_URLS,
      navigateFallback: "/index.html",
      importScripts: ["/push-sw.js"],
      navigateFallbackDenylist: [/^\/api\//],
      maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      runtimeCaching: [
        {
          urlPattern: /\/diagrams\/.*\.svg(\?.*)?$/,
          handler: "CacheFirst",
          options: {
            // Đổi tên khi vẽ lại hình ở cùng đường dẫn (#261), để máy đã cài PWA không giữ hình cũ tới 180 ngày.
            // push-sw.js xoá các cache hình cũ khi service worker mới kích hoạt.
            cacheName: "cfop-diagrams-v4",
            expiration: { maxEntries: 5000, maxAgeSeconds: 60 * 60 * 24 * 180 },
            cacheableResponse: { statuses: [0, 200] },
          },
        },
        {
          urlPattern: /\/assets\/.*$/,
          handler: "CacheFirst",
          options: { cacheName: "cfop-assets" },
        },
      ],
    },
  }),
  ...(includeManusRuntime ? [vitePluginManusRuntime()] : []),
  vitePluginOptionalAnalytics(analyticsEndpoint, analyticsWebsiteId),
];

const CUBING_WORKER_CHUNK =
  /(search-worker-entry|inside-[A-Z0-9]+|search-dynamic-|twips-|chunk-[A-Z0-9]{8}|puzzle-geometry)/;

/** Băm toàn bộ hình case: hình đổi thì URL đổi, không cần nhớ tăng tên cache. */
function diagramVersion() {
  const hash = createHash("sha256");
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else hash.update(entry.name).update(readFileSync(file));
    }
  };
  walk(path.resolve(import.meta.dirname, "client", "public", "diagrams"));
  return hash.digest("hex").slice(0, 10);
}

export default defineConfig({
  plugins,
  define: { __DIAGRAM_VERSION__: JSON.stringify(diagramVersion()) },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@solver-wasm": path.resolve(
        import.meta.dirname,
        "packages",
        "solver",
        "solver-wasm",
        "pkg",
      ),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    chunkSizeWarningLimit: 750,
    modulePreload: {
      resolveDependencies: (filename, deps, { hostId }) =>
        CUBING_WORKER_CHUNK.test(hostId) || CUBING_WORKER_CHUNK.test(filename)
          ? []
          : deps,
    },
    rollupOptions: {
      output: {
        chunkFileNames: chunk =>
          CUBING_WORKER_CHUNK.test(chunk.name)
            ? "assets/[name]-w3-[hash].js"
            : "assets/[name]-[hash].js",
        manualChunks(id) {
          if (id.includes("solverWorker")) return "solver";
        },
      },
    },
  },
  optimizeDeps: {
    exclude: ["cubing", "cubing/scramble", "cubing/twisty"],
  },
  server: {
    host: true,
    allowedHosts: [
      ".manuspre.computer",
      ".manus.computer",
      ".manus-asia.computer",
      ".manuscomputer.ai",
      ".manusvm.computer",
      "localhost",
      "127.0.0.1",
    ],
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
