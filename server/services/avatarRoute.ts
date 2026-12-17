import type { Express } from "express";
import { getCfopAccountAvatar } from "../db";
import { decodeAvatarDataUrl } from "./avatarImage";

/**
 * GET /api/avatar/:accountId — phục vụ ảnh đại diện tự tải lên. URL luôn kèm ?v=<mốc> nên
 * trình duyệt giữ cache lâu; đổi ảnh là đổi mốc, tức đổi URL.
 */
export function registerAvatarRoute(app: Express) {
  app.get("/api/avatar/:accountId", async (req, res) => {
    const accountId = Number(req.params.accountId);
    if (!Number.isSafeInteger(accountId) || accountId <= 0) return void res.status(404).end();
    try {
      const row = await getCfopAccountAvatar(accountId);
      const image = row ? decodeAvatarDataUrl(row.image) : null;
      if (!image) return void res.status(404).end();
      res.setHeader("Content-Type", image.mime);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", req.query.v ? "public, max-age=31536000, immutable" : "public, max-age=300");
      res.send(image.bytes);
    } catch {
      res.status(500).end();
    }
  });
}
