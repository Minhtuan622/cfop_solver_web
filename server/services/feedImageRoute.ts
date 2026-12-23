import type { Express, Request } from "express";
import { findFeedImageForServing } from "../db";
import { getCfopAccountFromRequest } from "./cfopAccountAuth";
import { loadImage } from "./imageStore";

/**
 * Kiểm theo đúng người đang xem (để chặn nhau cũng có hiệu lực với ảnh công khai). Ảnh ai cũng xem được
 * thì cache lâu; ảnh có giới hạn người xem thì trình duyệt hỏi lại mỗi lần.
 */
async function findForRequest(req: Request, token: string) {
  const viewer = await getCfopAccountFromRequest(req);
  const row = await findFeedImageForServing(token, viewer?.id ?? null);
  if (!row) return null;
  const open = viewer ? (await findFeedImageForServing(token, null)) !== null : true;
  return { image: row.image, cacheControl: open ? "private, max-age=31536000, immutable" : "private, no-cache" };
}

/**
 * GET /api/feed-image/:token — ảnh đính kèm bài trên bảng tin. Chỉ người đọc được bài mới mở được ảnh
 * (nhóm cần lời mời thì chỉ thành viên, tài khoản riêng tư thì chỉ người được xem); không thì 404.
 * Ảnh không đổi theo token (sửa bài là thêm ảnh mới với token mới).
 */
export function registerFeedImageRoute(app: Express) {
  app.get("/api/feed-image/:token", async (req, res) => {
    const token = String(req.params.token ?? "");
    if (!/^[A-Za-z0-9_-]{16,32}$/.test(token)) return void res.status(404).end();
    try {
      const found = await findForRequest(req, token);
      if (!found) return void res.status(404).end();
      const etag = `"${token}"`;
      // Header cache chỉ đặt khi trả được ảnh, để trình duyệt không nhớ lâu một lần lỗi.
      const cacheHeaders = { "Cache-Control": found.cacheControl, ETag: etag };
      if (req.headers["if-none-match"] === etag) return void res.set(cacheHeaders).status(304).end();
      const image = await loadImage("feed", token, found.image);
      if (!image) return void res.status(404).end();
      res.set(cacheHeaders);
      res.setHeader("Content-Type", image.mime);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.send(image.bytes);
    } catch {
      res.status(500).end();
    }
  });
}
