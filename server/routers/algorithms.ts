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

const isDuplicateKey = (error: unknown) => {
  const { code, cause } = (error ?? {}) as { code?: string; cause?: { code?: string } };
  return code === "ER_DUP_ENTRY" || cause?.code === "ER_DUP_ENTRY";
};

/**
 * Chạy lần lượt các lượt gửi của cùng một tài khoản. Giới hạn mỗi ngày đếm rồi mới chèn, nên hai lượt gửi song song
 * có thể cùng thấy còn suất; xếp hàng theo tài khoản thì lượt sau luôn đếm cả dòng lượt trước vừa chèn.
 * Chỉ có tác dụng trong một tiến trình, đủ cho cách chạy một instance hiện nay.
 */
const accountQueues = new Map<number, Promise<unknown>>();
function oneAtATime<T>(accountId: number, task: () => Promise<T>): Promise<T> {
  const previous = accountQueues.get(accountId) ?? Promise.resolve();
  const run = previous.then(task, task);
  const settled = run.catch(() => undefined);
  accountQueues.set(accountId, settled);
  void settled.then(() => {
    if (accountQueues.get(accountId) === settled) accountQueues.delete(accountId);
  });
  return run;
}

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
      const accountId = ctx.cfopAccount.id;
      const existingResult = (row: { id: number; algorithm: string; status?: string }) => {
        // Công thức đã bị ẩn khỏi danh sách cộng đồng: nói rõ thay vì báo là đã có người chia sẻ trong khi không ai thấy nó.
        if (row.status === "hidden")
          throw new TRPCError({ code: "FORBIDDEN", message: "Công thức này đã bị ẩn khỏi danh sách cộng đồng nên không chia sẻ lại được. Bạn vẫn dùng được nó làm công thức riêng." });
        return { id: row.id, created: false, algorithm: row.algorithm };
      };
      const existing = await findAlgorithmSubmission(input.caseId, checked.key);
      if (existing) return existingResult(existing);
      return oneAtATime(accountId, async () => {
        const recent = await countAccountAlgorithmSubmissionsSince(accountId, new Date(Date.now() - SUBMISSION_WINDOW_MS));
        if (recent >= SUBMISSIONS_PER_DAY)
          throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Bạn đã gửi quá nhiều công thức hôm nay. Hãy thử lại vào ngày mai." });
        try {
          const id = await insertAlgorithmSubmission({ caseId: input.caseId, algorithm: checked.algorithm, algorithmKey: checked.key, accountId });
          return { id, created: true, algorithm: checked.algorithm };
        } catch (error) {
          // Chỉ lỗi trùng khoá mới có nghĩa là người khác vừa gửi cùng công thức; lỗi DB khác phải nổi lên để còn thấy trong log.
          if (!isDuplicateKey(error)) throw error;
          const raced = await findAlgorithmSubmission(input.caseId, checked.key);
          if (raced) return existingResult(raced);
          throw error;
        }
      });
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
