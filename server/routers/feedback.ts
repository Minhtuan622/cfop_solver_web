import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { BUG_CATEGORIES, TEXT_MAX, TITLE_MAX, isReportReady } from "../../shared/bugReport";
import { publicProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import { bugReportEmailConfigured, sendBugReportEmail } from "../services/bugReportMail";

const environmentInput = z.object({
  page: z.string().max(200),
  language: z.string().max(10),
  theme: z.string().max(20),
  viewport: z.string().max(40),
  userAgent: z.string().max(200),
});

const bugReportInput = z.object({
  category: z.enum(BUG_CATEGORIES),
  title: z.string().max(TITLE_MAX),
  steps: z.string().max(TEXT_MAX),
  expected: z.string().max(TEXT_MAX),
  environment: environmentInput.nullable(),
  contact: z.union([z.literal(""), z.string().trim().email("Email không hợp lệ.").max(320)]).optional(),
});

export const feedbackRouter = router({
  /** Whether the page can send reports by email (otherwise it falls back to GitHub). */
  bugReportStatus: publicProcedure.query(() => ({ email: bugReportEmailConfigured() })),
  reportBug: publicProcedure
    .input(bugReportInput)
    .use(rateLimitMiddleware("bugReport", () => ""))
    .mutation(async ({ input }) => {
      if (!isReportReady(input)) throw new TRPCError({ code: "BAD_REQUEST", message: "Báo lỗi cần tóm tắt và các bước để gặp lỗi." });
      if (!bugReportEmailConfigured()) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Gửi báo lỗi qua email chưa được bật trên máy chủ." });
      try {
        await sendBugReportEmail(input);
      } catch (error) {
        console.error("[Feedback] Bug report email failed", error);
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Chưa gửi được báo lỗi, bạn thử lại sau hoặc gửi qua GitHub nhé." });
      }
      return { sent: true } as const;
    }),
});
