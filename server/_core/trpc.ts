import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { serverMessageKeys } from "../../shared/serverMessages";
import {
  clientAddress,
  RateLimiter,
  type RateLimitRule,
} from "../infrastructure/rateLimit";
import { proxyTrustEnabled } from "./proxy";
import { featureOfProcedure } from "../../shared/siteFeatures";
import { assertFeatureEnabled } from "../services/siteFeatures";
import type { TrpcContext } from "./context";

export const UNEXPECTED_ERROR_MESSAGE = "Có lỗi xảy ra, vui lòng thử lại.";

export const VALIDATION_ERROR_PREFIX = "Dữ liệu không hợp lệ:";

function restatesCause(error: TRPCError): boolean {
  if (error.cause == null) return false;
  const causeMessage = (error.cause as { message?: unknown }).message;
  return (
    error.message ===
    (typeof causeMessage === "string" ? causeMessage : undefined)
  );
}

function firstSchemaIssue(
  error: TRPCError
): { path: string; message: string } | null {
  if (error.code !== "BAD_REQUEST" || !restatesCause(error)) return null;
  const issues = (error.cause as { issues?: unknown }).issues;
  if (!Array.isArray(issues) || issues.length === 0) return null;
  const issue = issues.find(
    (candidate): candidate is { message?: unknown; path?: unknown } =>
      typeof candidate === "object" && candidate !== null
  );
  if (!issue || typeof issue.message !== "string" || !issue.message.trim())
    return null;
  const path = Array.isArray(issue.path)
    ? issue.path
        .filter(part => typeof part === "string" || typeof part === "number")
        .join(".")
    : "";
  return { path, message: issue.message.trim() };
}

function visitorMessage(error: TRPCError): string {
  if (error.code === "INTERNAL_SERVER_ERROR" && restatesCause(error))
    return UNEXPECTED_ERROR_MESSAGE;
  const issue = firstSchemaIssue(error);
  if (!issue) return error.message;
  const named = Object.hasOwn(serverMessageKeys, issue.message);
  const detail =
    !named && issue.path ? `${issue.path}: ${issue.message}` : issue.message;
  return `${VALIDATION_ERROR_PREFIX} ${detail}`;
}

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter: ({ shape, error, path }) => {
    const message = visitorMessage(error);
    if (message !== error.message) {
      console.error(
        `[trpc] hidden error detail in "${path ?? "unknown"}":`,
        error.cause ?? error
      );
    }
    const { stack: _stack, ...data } = shape.data;
    return { ...shape, message, data };
  },
});

export const router = t.router;
export const authRateLimiter = new RateLimiter();

const MINUTE = 60 * 1000;

/**
 * Trần chung cho mọi thao tác ghi (mutation) chưa có giới hạn riêng: theo địa chỉ và theo tài khoản. Đủ rộng cho
 * người dùng thật (40 lần ghi mỗi phút suốt 15 phút), chỉ chặn script spam vào các API như phòng thi, công thức,
 * thử thách ngày hay đăng ký thông báo. Các thao tác đăng nhập, đăng ký, gửi thư vẫn có giới hạn chặt hơn bên dưới.
 */
export const WRITE_RATE_LIMIT: RateLimitRule = { limit: 600, windowMs: 15 * MINUTE };

const writeGuard = t.middleware(async ({ ctx, type, next }) => {
  if (type !== "mutation" || !ctx.req) return next();
  const address = clientAddress(
    ctx.req as {
      headers: Record<string, string | string[] | undefined>;
      socket?: { remoteAddress?: string };
    },
    proxyTrustEnabled()
  );
  const keys = [`write:address:${address}`];
  const accountId = (ctx as { cfopAccount?: { id?: unknown } | null }).cfopAccount?.id;
  if (accountId !== undefined && accountId !== null) keys.push(`write:account:${String(accountId)}`);
  for (const key of keys) {
    const result = authRateLimiter.consume(key, WRITE_RATE_LIMIT);
    if (!result.allowed) {
      ctx.res?.setHeader("Retry-After", String(Math.ceil(result.retryAfterMs / 1000)));
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.",
      });
    }
  }
  return next();
});

/** Tính năng quản trị viên đã tắt thì mọi thủ tục của nó đều bị chặn, kể cả khi gọi thẳng API. */
const featureGuard = t.middleware(async ({ path, next }) => {
  const feature = featureOfProcedure(path);
  if (feature) await assertFeatureEnabled(feature);
  return next();
});

export const publicProcedure = t.procedure.use(writeGuard).use(featureGuard);

export const AUTH_RATE_LIMITS = {
  login: {
    address: { limit: 60, windowMs: 15 * MINUTE },
    subject: { limit: 10, windowMs: 15 * MINUTE },
  },
  register: {
    address: { limit: 30, windowMs: 60 * MINUTE },
    subject: { limit: 5, windowMs: 60 * MINUTE },
  },
  requestPasswordReset: {
    address: { limit: 20, windowMs: 60 * MINUTE },
    subject: { limit: 5, windowMs: 60 * MINUTE },
  },
  resetPassword: {
    address: { limit: 20, windowMs: 15 * MINUTE },
    subject: null,
  },
  // Trang nào cũng hỏi chuông; cả lớp dùng chung một mạng vẫn phải xem được.
  alerts: {
    address: { limit: 600, windowMs: 15 * MINUTE },
    subject: null,
  },
  telemetry: {
    address: { limit: 120, windowMs: 15 * MINUTE },
    subject: null,
  },
  bugReport: {
    address: { limit: 5, windowMs: 60 * MINUTE },
    subject: null,
  },
  contact: {
    address: { limit: 5, windowMs: 60 * MINUTE },
    subject: null,
  },
  avatarUpload: {
    address: { limit: 30, windowMs: 60 * MINUTE },
    subject: null,
  },
  // Mỗi lần tải ảnh nền ghi tới 2 MB vào MySQL; người dùng thật đổi ảnh vài lần là cùng.
  backgroundUpload: {
    address: { limit: 30, windowMs: 60 * MINUTE },
    subject: null,
  },
  // Theo dõi, kết bạn, chặn: bấm qua lại nhiều vẫn thoải mái, chỉ chặn script gửi lời mời hàng loạt.
  social: {
    address: { limit: 300, windowMs: 15 * MINUTE },
    subject: null,
  },
  socialSearch: {
    address: { limit: 120, windowMs: 15 * MINUTE },
    subject: null,
  },
  socialReport: {
    address: { limit: 20, windowMs: 60 * MINUTE },
    subject: null,
  },
  // Đăng bài, thích, bình luận trên bảng tin: đủ cho người dùng thật, chặn script spam.
  feedWrite: {
    address: { limit: 300, windowMs: 15 * MINUTE },
    subject: null,
  },
  // Gửi tin nhắn: người nhắn nhanh tay vẫn thoải mái, script gửi tin hàng loạt thì bị chặn.
  chatWrite: {
    address: { limit: 120, windowMs: 5 * MINUTE },
    subject: null,
  },
  // Báo đang nhập: trang gửi tối đa mỗi 3 giây một lần khi đang gõ, nên gõ liền 5 phút cũng chưa chạm trần.
  chatTyping: {
    address: { limit: 240, windowMs: 5 * MINUTE },
    subject: null,
  },
  // Tìm chữ trong cuộc trò chuyện: trang chờ người dùng ngừng gõ rồi mới hỏi, nên 120 lần trong 5 phút là dư.
  chatSearch: {
    address: { limit: 120, windowMs: 5 * MINUTE },
    subject: null,
  },
  // Tìm bài theo chữ: trang chờ ngừng gõ rồi mới hỏi; mỗi lần đọc tối đa vài chục nghìn dòng nên giữ thấp.
  feedSearch: {
    address: { limit: 60, windowMs: 5 * MINUTE },
    subject: null,
  },
  // Gợi ý hashtag khi gõ "#": trang chờ ngừng gõ rồi mới hỏi.
  feedTagSuggest: {
    address: { limit: 240, windowMs: 5 * MINUTE },
    subject: null,
  },
} as const satisfies Record<
  string,
  { address: RateLimitRule; subject: RateLimitRule | null }
>;

export type AuthRateLimitAction = keyof typeof AUTH_RATE_LIMITS;

export function rateLimitMiddleware<TAction extends AuthRateLimitAction>(
  action: TAction,
  subject: (input: unknown) => string
) {
  const rules = AUTH_RATE_LIMITS[action];
  return t.middleware(async ({ ctx, input, next }) => {
    const address = clientAddress(
      ctx.req as {
        headers: Record<string, string | string[] | undefined>;
        socket?: { remoteAddress?: string };
      },
      proxyTrustEnabled()
    );
    const target = subject(input);

    const buckets: { key: string; rule: RateLimitRule }[] = [
      { key: `${action}:address:${address}`, rule: rules.address },
    ];
    if (rules.subject && target)
      buckets.push({ key: `${action}:subject:${target}`, rule: rules.subject });

    let tightest: { limit: number; remaining: number } | null = null;

    for (const bucket of buckets) {
      const result = authRateLimiter.consume(bucket.key, bucket.rule);

      if (!result.allowed) {
        ctx.res.setHeader("X-RateLimit-Limit", String(result.limit));
        ctx.res.setHeader("X-RateLimit-Remaining", "0");
        ctx.res.setHeader(
          "Retry-After",
          String(Math.ceil(result.retryAfterMs / 1000))
        );
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.",
        });
      }

      if (!tightest || result.remaining < tightest.remaining)
        tightest = { limit: result.limit, remaining: result.remaining };
    }

    if (tightest) {
      ctx.res.setHeader("X-RateLimit-Limit", String(tightest.limit));
      ctx.res.setHeader("X-RateLimit-Remaining", String(tightest.remaining));
    }

    return next();
  });
}

export const cfopAccountProcedure = publicProcedure.use(
  t.middleware(async ({ ctx, next }) => {
    if (!ctx.cfopAccount)
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "CFOP_ACCOUNT_REQUIRED",
      });
    return next({ ctx: { ...ctx, cfopAccount: ctx.cfopAccount } });
  })
);
