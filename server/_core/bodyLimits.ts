import type { Express } from "express";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { json, urlencoded } from "express";

export const DEFAULT_BODY_LIMIT = "100kb";

export const LARGE_BODY_LIMIT = "4mb";

const LARGE_BODY_PROCEDURES = ["cfopAccount.cloudState.save", "cfopAccount.background.save", "cfopAccount.avatar.save"] as const;

/** Đăng hay sửa bài kèm tối đa 4 ảnh, mỗi ảnh tới 800 KB (base64 dài hơn khoảng 4/3). */
export const FEED_BODY_LIMIT = "5mb";
const FEED_BODY_PROCEDURES = ["feed.create", "feed.edit"] as const;

/** Tin nhắn chat kèm một ảnh tới 800 KB: ảnh dạng base64 gần 1,1 MB, cộng phần chữ. */
export const CHAT_BODY_LIMIT = "1200kb";

const TRPC_PROCEDURES_PREFIX = "/api/trpc/";

export const OVERSIZED_BODY_MESSAGE = "Dữ liệu gửi lên quá lớn.";

export function jsonBodyLimit(path: string | undefined): string {
  if (!path || !path.startsWith(TRPC_PROCEDURES_PREFIX)) return DEFAULT_BODY_LIMIT;
  const procedures = path.slice(TRPC_PROCEDURES_PREFIX.length).split(",");
  if (procedures.some((procedure) => FEED_BODY_PROCEDURES.includes(procedure as (typeof FEED_BODY_PROCEDURES)[number])))
    return FEED_BODY_LIMIT;
  if (procedures.some((procedure) => LARGE_BODY_PROCEDURES.includes(procedure as (typeof LARGE_BODY_PROCEDURES)[number])))
    return LARGE_BODY_LIMIT;
  return procedures.includes("chat.send") ? CHAT_BODY_LIMIT : DEFAULT_BODY_LIMIT;
}

/** Route nội bộ tự đọc thân request sau khi đã xác thực. */
const INTERNAL_PREFIX = "/api/internal/";

const limitedJsonParser: RequestHandler = (req, res, next) => {
  if (req.path.startsWith(INTERNAL_PREFIX)) return next();
  json({ limit: jsonBodyLimit(req.path) })(req, res, next);
};

const oversizedBodyResponder: (error: unknown, req: Request, res: Response, next: NextFunction) => void = (
  error,
  _req,
  res,
  next,
) => {
  if (error instanceof Error && (error as { type?: unknown }).type === "entity.too.large") {
    res.status(413).json({ message: OVERSIZED_BODY_MESSAGE });
    return;
  }
  next(error);
};

export function applyBodyLimits(app: Express): void {
  app.use(limitedJsonParser);
  app.use(urlencoded({ limit: DEFAULT_BODY_LIMIT, extended: true }));
  app.use(oversizedBodyResponder);
}
