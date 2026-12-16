import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { BUG_CATEGORIES, TEXT_MAX, TITLE_MAX, isReportReady } from "../../shared/bugReport";
import { publicProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import { bugReportEmailConfigured, sendBugReportEmail } from "../services/bugReportMail";
import { CONTACT_MESSAGE_MAX, CONTACT_NAME_MAX, CONTACT_TOPICS, isContactReady } from "../../shared/contactMessage";
import { contactEmailConfigured, sendContactEmail } from "../services/contactMail";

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

const contactInput = z.object({
  topic: z.enum(CONTACT_TOPICS),
  name: z.string().max(CONTACT_NAME_MAX),
  email: z.string().trim().email("Email không hợp lệ.").max(320),
  message: z.string().max(CONTACT_MESSAGE_MAX),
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
  /** Tin nhắn từ trang Liên hệ, gửi riêng tới email người làm app (không công khai như GitHub). */
  contact: publicProcedure
    .input(contactInput)
    .use(rateLimitMiddleware("contact", () => ""))
    .mutation(async ({ input }) => {
      if (!isContactReady(input)) throw new TRPCError({ code: "BAD_REQUEST", message: "Tin nhắn cần email và nội dung ít nhất 10 ký tự." });
      if (!contactEmailConfigured()) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Gửi tin nhắn qua email chưa được bật trên máy chủ." });
      try {
        await sendContactEmail(input);
      } catch (error) {
        console.error("[Feedback] Contact email failed", error);
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Chưa gửi được tin nhắn, bạn thử lại sau nhé." });
      }
      return { sent: true } as const;
    }),
});
