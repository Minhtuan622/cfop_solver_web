import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", () => ({
  findCfopAccountByEmail: vi.fn(),
  findCfopAccountPublicById: vi.fn(),
  markCfopAccountSignedIn: vi.fn(),
  createCfopAccount: vi.fn(),
  createCfopPasswordResetToken: vi.fn(),
  consumeCfopPasswordResetToken: vi.fn(),
  getCfopAccountCloudState: vi.fn(),
  saveCfopAccountCloudState: vi.fn(),
  updateCfopAccountAvatar: vi.fn(),
  updateCfopAccountPassword: vi.fn(),
  updateCfopAccountProfile: vi.fn(),
}));

import { appRouter } from "./routers";
import { getCfopAccountCloudState, saveCfopAccountCloudState } from "./db";

function makeContext() {
  return {
    cfopAccount: { id: 42, email: "cuber@example.com", displayName: "Cuber" },
    user: null,
    req: { headers: {}, socket: { remoteAddress: "203.0.113.9" } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext;
}

const payload = {
  schema: "cfop-account-cloud-state" as const,
  schemaVersion: 2 as const,
  baseVersion: null,
  capturedAt: Date.now(),
  timer: [],
  lastLayer: { study: { records: {}, dailyGoal: 0 }, masteredCaseKeys: [] },
  bldProfile: {} as never,
  bldLearningPath: {} as never,
};

describe("A1: cloud state dùng revision của dòng", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("truyền baseVersion của client xuống tầng db", async () => {
    vi.mocked(getCfopAccountCloudState).mockResolvedValue({
      version: 7,
    } as never);
    vi.mocked(saveCfopAccountCloudState).mockResolvedValue({
      version: 8,
    } as never);

    const caller = appRouter.createCaller(makeContext());
    await caller.cfopAccount.cloudState.save({ ...payload, baseVersion: 7 });

    expect(saveCfopAccountCloudState).toHaveBeenCalledWith(
      42,
      expect.anything(),
      7
    );
  });

  it("không tự dùng revision của máy chủ làm phiên bản mong đợi", async () => {
    vi.mocked(getCfopAccountCloudState).mockResolvedValue({
      version: 9,
    } as never);
    vi.mocked(saveCfopAccountCloudState).mockResolvedValue({
      version: 10,
    } as never);

    const caller = appRouter.createCaller(makeContext());
    await caller.cfopAccount.cloudState.save({ ...payload, baseVersion: 4 });

    expect(saveCfopAccountCloudState).toHaveBeenCalledWith(
      42,
      expect.anything(),
      4
    );
  });

  it("trả về revision mới sau khi ghi thành công", async () => {
    vi.mocked(getCfopAccountCloudState).mockResolvedValue({
      version: 3,
    } as never);
    vi.mocked(saveCfopAccountCloudState).mockResolvedValue({
      version: 4,
      updatedAt: new Date(1000),
    } as never);

    const caller = appRouter.createCaller(makeContext());
    const result = await caller.cfopAccount.cloudState.save({
      ...payload,
      baseVersion: 3,
    });

    expect(result.revision).toBe(4);
  });

  it("đổi lỗi xung đột của db thành TRPCError CONFLICT", async () => {
    vi.mocked(getCfopAccountCloudState).mockResolvedValue({
      version: 5,
    } as never);
    vi.mocked(saveCfopAccountCloudState).mockRejectedValue(
      Object.assign(new Error("Cloud state revision conflict"), {
        code: "CONFLICT",
        status: 409,
      })
    );

    const caller = appRouter.createCaller(makeContext());
    await expect(
      caller.cfopAccount.cloudState.save({ ...payload, baseVersion: 3 })
    ).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("cloudState.get trả về revision của dòng", async () => {
    vi.mocked(getCfopAccountCloudState).mockResolvedValue({
      version: 11,
      payload: { schema: "cfop-account-cloud-state" },
      updatedAt: new Date(0),
    } as never);

    const caller = appRouter.createCaller(makeContext());
    const result = await caller.cfopAccount.cloudState.get();

    expect(result?.revision).toBe(11);
  });

  it("tab cũ (thiếu baseVersion) nhận thông báo yêu cầu tải lại, không phải lỗi kỹ thuật", async () => {
    vi.mocked(getCfopAccountCloudState).mockResolvedValue({ version: 7 } as never);
    const caller = appRouter.createCaller(makeContext());
    const { baseVersion: _ignored, ...legacy } = payload;

    await expect(
      caller.cfopAccount.cloudState.save(legacy as never)
    ).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
      message:
        "Ứng dụng đã được cập nhật. Hãy tải lại trang để đồng bộ dữ liệu.",
    });
    expect(saveCfopAccountCloudState).not.toHaveBeenCalled();
  });

  it("chấp nhận payload của tab cũ (dùng `version` thay `schemaVersion`)", async () => {
    vi.mocked(getCfopAccountCloudState).mockResolvedValue({ version: 7 } as never);
    vi.mocked(saveCfopAccountCloudState).mockResolvedValue({ version: 8 } as never);
    const caller = appRouter.createCaller(makeContext());

    await caller.cfopAccount.cloudState.save({
      ...payload,
      schemaVersion: undefined,
      version: 2,
    } as never);

    const stored = vi.mocked(saveCfopAccountCloudState).mock.calls[0]?.[1] as
      | Record<string, unknown>
      | undefined;
    expect(stored?.schemaVersion).toBe(2);
    expect(stored?.version).toBeUndefined();
  });
});

describe("bản web cũ còn mở song song", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lưu không kèm tiến độ ôn CFOP và BLD thì giữ bản đang có trên tài khoản", async () => {
    const lane = { study: { records: { "oll:1": {} }, dailyGoal: 12 }, masteredCaseKeys: ["oll:1"] };
    vi.mocked(getCfopAccountCloudState).mockResolvedValue({ version: 7, payload: { cfop: lane, bldStudy: lane } } as never);
    vi.mocked(saveCfopAccountCloudState).mockResolvedValue({ version: 8 } as never);

    await appRouter.createCaller(makeContext()).cfopAccount.cloudState.save({ ...payload, baseVersion: 7 });

    const stored = vi.mocked(saveCfopAccountCloudState).mock.calls[0]?.[1] as Record<string, unknown>;
    expect(stored.cfop).toEqual(lane);
    expect(stored.bldStudy).toEqual(lane);
  });
});
