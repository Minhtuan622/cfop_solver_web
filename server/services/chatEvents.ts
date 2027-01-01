import type { Express, Request, Response } from "express";
import { getCfopAccountFromRequest } from "./cfopAccountAuth";
import { isFeatureEnabled } from "./siteFeatures";
import { acquireChatStream, releaseChatStream, subscribeChatEvents, type ChatEvent } from "./chatEventBus";

export const CHAT_HEARTBEAT_MS = 15_000;

function writeEvent(res: Response, name: string, data: unknown) {
  res.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
}

/** Luồng sự kiện tin nhắn của tài khoản đang đăng nhập. Chỉ báo có thay đổi, không gửi nội dung tin. */
export function registerChatEventRoutes(app: Express) {
  app.get("/api/chat/events", async (req: Request, res: Response) => {
    const account = await getCfopAccountFromRequest(req).catch(() => null);
    if (!account) {
      res.status(401).json({ message: "unauthorized" });
      return;
    }
    if (!(await isFeatureEnabled("chat"))) {
      res.status(403).json({ message: "feature_off" });
      return;
    }
    if (!acquireChatStream(account.id)) {
      res.status(429).json({ message: "too_many_streams" });
      return;
    }

    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    req.socket.setKeepAlive(true);
    res.write("retry: 3000\n\n");
    writeEvent(res, "ready", {});

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      clearInterval(heartbeat);
      unsubscribe();
      releaseChatStream(account.id);
      res.end();
    };

    const unsubscribe = subscribeChatEvents(account.id, (event: ChatEvent) => {
      // Đang nhập chỉ là tín hiệu thoáng qua, gửi riêng để trang không tải lại tin nhắn mỗi lần có người gõ phím.
      if (!closed) writeEvent(res, event.type === "typing" ? "typing" : "change", event);
    });
    const heartbeat = setInterval(() => {
      if (!closed) res.write(": ping\n\n");
    }, CHAT_HEARTBEAT_MS);

    req.on("close", close);
    res.on("error", close);
  });
}
