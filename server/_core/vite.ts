import express, { type Express } from "express";
import fs from "fs";
import { type Server } from "http";
import { nanoid } from "nanoid";
import path from "path";
import type { InlineConfig, ViteDevServer } from "vite";
import { cacheControlForFile } from "./staticCache";
import { renderPageForRequest } from "../services/pageMeta";

export function isAssetPath(requestPath: string): boolean {
  return requestPath === "/assets" || requestPath.startsWith("/assets/");
}

function decodable(url: string): boolean {
  try {
    decodeURI(url);
    return true;
  } catch {
    return false;
  }
}

export async function setupVite(app: Express, server: Server) {
  const [{ createServer: createViteServer }, devConfig] = await Promise.all([
    import("vite"),
    import("../../vite.config"),
  ]);
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  const vite: ViteDevServer = await createViteServer({
    ...(devConfig.default satisfies InlineConfig as InlineConfig),
    configFile: false,
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);
  // Không gắn mẫu đường dẫn: Express cắt phần khớp mẫu khỏi req.path (thẻ của trang con thành thẻ trang chủ)
  // và trả 400 khi địa chỉ có mã % hỏng, trong khi trang vẫn mở được.
  app.use(async (req, res, next) => {
    const url = decodable(req.originalUrl) ? req.originalUrl : "/";

    if (isAssetPath(req.originalUrl.split("?")[0])) {
      res.status(404).json({ message: "Không tìm thấy." });
      return;
    }

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "../..",
        "client",
        "index.html"
      );

      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = await renderPageForRequest(template, req);
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html", Vary: "Accept-Language" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

const defaultDistPath = () =>
  process.env.NODE_ENV === "development"
    ? path.resolve(import.meta.dirname, "../..", "dist", "public")
    : path.resolve(import.meta.dirname, "public");

export function serveStatic(app: Express, distPath = defaultDistPath()) {
  if (!fs.existsSync(distPath)) {
    console.error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }

  app.use(
    express.static(distPath, {
      // index.html đi qua bước ghép thẻ bên dưới, kể cả trang chủ.
      index: false,
      setHeaders(res, filePath) {
        const cacheControl = cacheControlForFile(filePath);
        if (cacheControl) {
          res.setHeader("Cache-Control", cacheControl);
        }
      },
    }),
  );

  const indexHtmlPath = path.resolve(distPath, "index.html");
  const indexHtml = fs.existsSync(indexHtmlPath)
    ? fs.readFileSync(indexHtmlPath, "utf8")
    : undefined;

  app.use(async (req, res) => {
    if (isAssetPath(req.originalUrl.split("?")[0])) {
      res.status(404).json({ message: "Không tìm thấy." });
      return;
    }
    if (indexHtml === undefined) {
      res.status(404).send("Chưa xây dựng ứng dụng, chạy pnpm build.");
      return;
    }
    res
      .status(200)
      .set({ "Cache-Control": "no-cache", Vary: "Accept-Language" })
      .type("text/html")
      .send(await renderPageForRequest(indexHtml, req));
  });
}
