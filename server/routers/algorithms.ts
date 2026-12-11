import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { cfopAccountProcedure, publicProcedure, router } from "../_core/trpc";
import {
  clearAlgorithmAdoption,
  countAccountAlgorithmSubmissionsSince,
  findAlgorithmSubmission,
  findAlgorithmSubmissionById,
  insertAlgorithmSubmission,
  listApprovedAlgorithmSubmissions,
  setAlgorithmAdoption,
} from "../db";
import { checkSubmission, SUBMISSION_WINDOW_MS, SUBMISSIONS_PER_DAY } from "../services/algorithmSubmissions";

const caseInput = z.string().trim().min(1).max(64);

export const algorithmsRouter = router({
  list: publicProcedure.input(z.object({ caseId: caseInput })).query(async ({ input }) => {
    const rows = await listApprovedAlgorithmSubmissions(input.caseId);
    return rows.map(row => ({ id: row.id, algorithm: row.algorithm, adopters: Number(row.adopters) }));
  }),

  /** Gửi một công thức: máy tự kiểm, đúng thì hiện ngay, trùng công thức đã có thì không tạo dòng mới. */
  submit: cfopAccountProcedure
    .input(z.object({ caseId: caseInput, algorithm: z.string().max(2000) }))
    .mutation(async ({ ctx, input }) => {
      const checked = checkSubmission(input.caseId, input.algorithm);
      if (!checked.ok) {
        if (checked.reason === "caseMissing") throw new TRPCError({ code: "NOT_FOUND", message: "Case này không tồn tại." });
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: checked.reason === "wrong" ? "Công thức này không giải đúng case đã chọn." : "Công thức không hợp lệ hoặc có ký hiệu chưa hỗ trợ.",
        });
      }
      if (checked.isDefault) return { id: null, created: false, algorithm: checked.algorithm };
      const existing = await findAlgorithmSubmission(input.caseId, checked.key);
      if (existing) return { id: existing.id, created: false, algorithm: existing.algorithm };
      const recent = await countAccountAlgorithmSubmissionsSince(ctx.cfopAccount.id, new Date(Date.now() - SUBMISSION_WINDOW_MS));
      if (recent >= SUBMISSIONS_PER_DAY)
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Bạn đã gửi quá nhiều công thức hôm nay. Hãy thử lại vào ngày mai." });
      try {
        const id = await insertAlgorithmSubmission({ caseId: input.caseId, algorithm: checked.algorithm, algorithmKey: checked.key, accountId: ctx.cfopAccount.id });
        return { id, created: true, algorithm: checked.algorithm };
      } catch {
        // Hai lần gửi cùng lúc: dòng đã được người kia tạo.
        const raced = await findAlgorithmSubmission(input.caseId, checked.key);
        if (raced) return { id: raced.id, created: false, algorithm: raced.algorithm };
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Có lỗi xảy ra, vui lòng thử lại." });
      }
    }),

  /** Chọn (hoặc bỏ chọn khi submissionId là null) một công thức cộng đồng làm công thức riêng. */
  adopt: cfopAccountProcedure
    .input(z.object({ caseId: caseInput, submissionId: z.number().int().positive().nullable() }))
    .mutation(async ({ ctx, input }) => {
      if (input.submissionId === null) {
        await clearAlgorithmAdoption(ctx.cfopAccount.id, input.caseId);
        return { ok: true };
      }
      const submission = await findAlgorithmSubmissionById(input.submissionId);
      if (!submission || submission.caseId !== input.caseId || submission.status !== "approved")
        throw new TRPCError({ code: "NOT_FOUND", message: "Không tìm thấy." });
      await setAlgorithmAdoption(ctx.cfopAccount.id, input.caseId, submission.id);
      return { ok: true };
    }),
});
