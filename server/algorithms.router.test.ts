import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", () => ({
  clearAlgorithmAdoption: vi.fn(),
  countAccountAlgorithmSubmissionsSince: vi.fn(),
  findAlgorithmSubmission: vi.fn(),
  findAlgorithmSubmissionById: vi.fn(),
  insertAlgorithmSubmission: vi.fn(),
  listApprovedAlgorithmSubmissions: vi.fn(),
  setAlgorithmAdoption: vi.fn(),
}));

import { appRouter } from "./routers";
import { checkSubmission, hashAlgorithmKey, SUBMISSIONS_PER_DAY } from "./services/algorithmSubmissions";
import {
  clearAlgorithmAdoption,
  countAccountAlgorithmSubmissionsSince,
  findAlgorithmSubmission,
  findAlgorithmSubmissionById,
  insertAlgorithmSubmission,
  listApprovedAlgorithmSubmissions,
  setAlgorithmAdoption,
} from "./db";

const ctx = { cfopAccount: { id: 7 }, req: {}, res: {} } as unknown as TrpcContext;
const anonymous = { cfopAccount: null, req: {}, res: {} } as unknown as TrpcContext;
const caller = (context: TrpcContext) => appRouter.createCaller(context);

// OLL 27 (Sune) là case cố định trong catalog; chọn một công thức khác giải cùng case.
const SUNE_CASE = "OLL-27";
const SUNE = "R U R' U R U2 R'";
const SUNE_ALT = "R U R' U R U2 R' U2";
const SUNE_WITH_AUF = `U ${SUNE}`;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(countAccountAlgorithmSubmissionsSince).mockResolvedValue(0);
  vi.mocked(findAlgorithmSubmission).mockResolvedValue(null);
  vi.mocked(insertAlgorithmSubmission).mockResolvedValue(11);
});

describe("checkSubmission", () => {
  it("nhận công thức đúng, kể cả lệch AUF, và từ chối công thức sai hoặc case lạ", () => {
    expect(checkSubmission(SUNE_CASE, SUNE_WITH_AUF)).toMatchObject({ ok: true });
    expect(checkSubmission(SUNE_CASE, "R U R'")).toEqual({ ok: false, reason: "wrong" });
    expect(checkSubmission(SUNE_CASE, "R U Q")).toEqual({ ok: false, reason: "unsupported" });
    expect(checkSubmission("KHONG-CO", SUNE)).toEqual({ ok: false, reason: "caseMissing" });
  });

  it("OLL thay thế để lại PLL khác vẫn được nhận, PLL thì phải giải hết", () => {
    expect(checkSubmission("OLL-21", "R U R' U R U' R' U R U2 R'")).toMatchObject({ ok: true, isDefault: false });
    expect(checkSubmission("PLL-Ua", "R' U R' U' R' U' R' U R U R2")).toEqual({ ok: false, reason: "wrong" });
  });

  it("hai cách viết cùng công thức cho cùng một khoá", () => {
    const a = checkSubmission(SUNE_CASE, "R U R' U R U2 R'");
    const b = checkSubmission(SUNE_CASE, "(R U R') (U R U2 R')");
    expect(a.ok && b.ok && a.key === b.key).toBe(true);
    expect(hashAlgorithmKey("R U")).toHaveLength(64);
  });
});

describe("algorithms.submit", () => {
  it("công thức đúng thì được nhận và hiện ngay", async () => {
    const result = await caller(ctx).algorithms.submit({ caseId: SUNE_CASE, algorithm: SUNE_WITH_AUF });
    expect(result).toEqual({ id: 11, created: true, algorithm: SUNE_WITH_AUF });
    expect(insertAlgorithmSubmission).toHaveBeenCalledWith(expect.objectContaining({ caseId: SUNE_CASE, accountId: 7, algorithm: SUNE_WITH_AUF }));
  });

  it("công thức sai bị từ chối và không ghi gì", async () => {
    await expect(caller(ctx).algorithms.submit({ caseId: SUNE_CASE, algorithm: "R U R'" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: "Công thức này không giải đúng case đã chọn.",
    });
    expect(insertAlgorithmSubmission).not.toHaveBeenCalled();
  });

  it("đề xuất trùng công thức đã có thì không tạo dòng mới", async () => {
    vi.mocked(findAlgorithmSubmission).mockResolvedValue({ id: 5, algorithm: SUNE_ALT } as never);
    const result = await caller(ctx).algorithms.submit({ caseId: SUNE_CASE, algorithm: SUNE_ALT });
    expect(result).toEqual({ id: 5, created: false, algorithm: SUNE_ALT });
    expect(insertAlgorithmSubmission).not.toHaveBeenCalled();
  });

  it("trùng công thức mặc định thì cũng không tạo dòng mới", async () => {
    const result = await caller(ctx).algorithms.submit({ caseId: SUNE_CASE, algorithm: "R U R' U R U2 R'" });
    expect(result.created).toBe(false);
    expect(insertAlgorithmSubmission).not.toHaveBeenCalled();
  });

  it("giới hạn số lần gửi mỗi ngày", async () => {
    vi.mocked(countAccountAlgorithmSubmissionsSince).mockResolvedValue(SUBMISSIONS_PER_DAY);
    await expect(caller(ctx).algorithms.submit({ caseId: SUNE_CASE, algorithm: SUNE_WITH_AUF })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    expect(insertAlgorithmSubmission).not.toHaveBeenCalled();
  });

  it("hai lượt gửi song song không vượt giới hạn mỗi ngày", async () => {
    let stored = SUBMISSIONS_PER_DAY - 1;
    vi.mocked(countAccountAlgorithmSubmissionsSince).mockImplementation(async () => stored);
    vi.mocked(insertAlgorithmSubmission).mockImplementation(async () => {
      await new Promise(resolve => setTimeout(resolve, 5));
      stored += 1;
      return stored;
    });
    const results = await Promise.allSettled([
      caller(ctx).algorithms.submit({ caseId: SUNE_CASE, algorithm: SUNE_WITH_AUF }),
      caller(ctx).algorithms.submit({ caseId: SUNE_CASE, algorithm: SUNE_ALT }),
    ]);
    expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
    expect(insertAlgorithmSubmission).toHaveBeenCalledTimes(1);
  });

  it("lỗi DB không phải trùng khoá thì không bị nuốt", async () => {
    const failure = Object.assign(new Error("connection lost"), { code: "PROTOCOL_CONNECTION_LOST" });
    vi.mocked(insertAlgorithmSubmission).mockRejectedValue(failure);
    await expect(caller(ctx).algorithms.submit({ caseId: SUNE_CASE, algorithm: SUNE_WITH_AUF })).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR" });
    expect(findAlgorithmSubmission).toHaveBeenCalledTimes(1);
  });

  it("trùng khoá vì người khác vừa gửi thì trả dòng của người đó", async () => {
    vi.mocked(insertAlgorithmSubmission).mockRejectedValue(Object.assign(new Error("dup"), { code: "ER_DUP_ENTRY" }));
    vi.mocked(findAlgorithmSubmission).mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 9, algorithm: SUNE_ALT, status: "approved" } as never);
    expect(await caller(ctx).algorithms.submit({ caseId: SUNE_CASE, algorithm: SUNE_WITH_AUF })).toEqual({ id: 9, created: false, algorithm: SUNE_ALT });
  });

  it("công thức đã bị ẩn thì báo rõ, không báo là đã có người chia sẻ", async () => {
    vi.mocked(findAlgorithmSubmission).mockResolvedValue({ id: 5, algorithm: SUNE_ALT, status: "hidden" } as never);
    await expect(caller(ctx).algorithms.submit({ caseId: SUNE_CASE, algorithm: SUNE_ALT })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(insertAlgorithmSubmission).not.toHaveBeenCalled();
  });

  it("cần đăng nhập", async () => {
    await expect(caller(anonymous).algorithms.submit({ caseId: SUNE_CASE, algorithm: SUNE })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

describe("algorithms.list và adopt", () => {
  it("list trả công thức cộng đồng kèm số người chọn, ai cũng xem được", async () => {
    vi.mocked(listApprovedAlgorithmSubmissions).mockResolvedValue([{ id: 3, algorithm: SUNE_ALT, adopters: "4", createdAt: new Date() }] as never);
    await expect(caller(anonymous).algorithms.list({ caseId: SUNE_CASE })).resolves.toEqual([{ id: 3, algorithm: SUNE_ALT, adopters: 4 }]);
  });

  it("adopt chỉ nhận công thức cùng case và đã được nhận", async () => {
    vi.mocked(findAlgorithmSubmissionById).mockResolvedValue({ id: 3, caseId: "OLL-01", status: "approved" } as never);
    await expect(caller(ctx).algorithms.adopt({ caseId: SUNE_CASE, submissionId: 3 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    vi.mocked(findAlgorithmSubmissionById).mockResolvedValue({ id: 3, caseId: SUNE_CASE, status: "approved" } as never);
    await expect(caller(ctx).algorithms.adopt({ caseId: SUNE_CASE, submissionId: 3 })).resolves.toEqual({ ok: true });
    expect(setAlgorithmAdoption).toHaveBeenCalledWith(7, SUNE_CASE, 3);
  });

  it("adopt với null thì bỏ chọn", async () => {
    await caller(ctx).algorithms.adopt({ caseId: SUNE_CASE, submissionId: null });
    expect(clearAlgorithmAdoption).toHaveBeenCalledWith(7, SUNE_CASE);
  });
});
