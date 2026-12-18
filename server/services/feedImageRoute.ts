import type { Express } from "express";
import { findFeedImageForServing } from "../db";
import { loadImage } from "./imageStore";

/**
 * GET /api/feed-image/:token — ảnh đính kèm bài trên bảng tin. Token ngẫu nhiên, ảnh không đổi
 * (sửa bài là thêm ảnh mới với token mới) nên cache được lâu. Bài bị ẩn hay tác giả bị khoá thì 404.
 */
export function registerFeedImageRoute(app: Express) {
  app.get("/api/feed-image/:token", async (req, res) => {
    const token = String(req.params.token ?? "");
    if (!/^[A-Za-z0-9_-]{16,32}$/.test(token)) return void res.status(404).end();
    try {
      const row = await findFeedImageForServing(token);
      const image = row ? await loadImage("feed", token, row.image) : null;
      if (!image) return void res.status(404).end();
      res.setHeader("ETag", `"${token}"`);
      res.setHeader("Content-Type", image.mime);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
      res.send(image.bytes);
    } catch {
      res.status(500).end();
    }
  });
}
