import type { Express } from "express";
import { canViewConversation, findChatImageForServing } from "../db";
import { getCfopAccountFromRequest } from "./cfopAccountAuth";
import { isCommunityAdminAccount } from "./communityAdmin";
import { loadImage } from "./imageStore";

/**
 * GET /api/chat-image/:token — ảnh gửi trong tin nhắn. Khác ảnh bảng tin, ảnh này chỉ người đang
 * đọc được cuộc trò chuyện mới mở được (và quản trị viên, để xem tin bị báo cáo). Tin đã bị ẩn
 * hay đã thu hồi thì người trong cuộc trò chuyện cũng không mở được nữa.
 */
export function registerChatImageRoute(app: Express) {
  app.get("/api/chat-image/:token", async (req, res) => {
    const token = String(req.params.token ?? "");
    if (!/^[A-Za-z0-9_-]{16,32}$/.test(token)) return void res.status(404).end();
    try {
      const viewer = await getCfopAccountFromRequest(req).catch(() => null);
      if (!viewer) return void res.status(404).end();
      const row = await findChatImageForServing(token);
      if (!row) return void res.status(404).end();
      const gone = row.hiddenAt != null || row.recalledAt != null;
      const allowed = !gone && (await canViewConversation(row.conversationId, viewer.id))
        || (await isCommunityAdminAccount({ id: viewer.id, email: viewer.email }));
      if (!allowed) return void res.status(404).end();
      // Ảnh không đổi theo token: trình duyệt hỏi lại mỗi lần (để kiểm quyền) nhưng không phải tải lại.
      const etag = `"${token}"`;
      res.setHeader("Cache-Control", "private, no-cache");
      res.setHeader("ETag", etag);
      if (req.headers["if-none-match"] === etag) return void res.status(304).end();
      const image = await loadImage("chat", token, row.image);
      if (!image) return void res.status(404).end();
      res.setHeader("Content-Type", image.mime);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.send(image.bytes);
    } catch {
      res.status(500).end();
    }
  });
}
