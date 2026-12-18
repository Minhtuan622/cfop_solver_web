import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", async () => {
  const admin = await vi.importActual<typeof import("./db/admin")>("./db/admin");
  const chat = await vi.importActual<typeof import("./db/chat")>("./db/chat");
  const mocked = Object.fromEntries(
    Object.entries({ ...chat, ...admin }).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value])
  );
  return { ...mocked, listCfopIdentities: vi.fn() };
});
vi.mock("./services/notifications", () => ({ queueNotification: vi.fn() }));

import { appRouter } from "./routers";
import * as db from "./db";
import { ACCOUNT_LOCKED_MESSAGE, assertAccountNotLocked, communityAdminEmails, isCommunityAdminEmail } from "./services/communityAdmin";
import { serverMessageKeys } from "../shared/serverMessages";
import { subscribeChatEvents } from "./services/chatEventBus";
import { queueNotification } from "./services/notifications";

const mocked = vi.mocked(db);
const ADMIN_EMAIL = "admin@example.com";

function caller(accountId: number, email: string) {
  return appRouter.createCaller({
    cfopAccount: { id: accountId, email },
    req: { headers: {}, socket: { remoteAddress: `10.2.${accountId}.1` } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext);
}

function author(id: number, lockedAt: Date | null = null) {
  return { id, displayName: `Người ${id}`, avatarUrl: "", wcaId: null, isPrivate: false, lockedAt };
}

const openReport = { id: 7, reporterId: 3, targetType: "comment", targetId: 40, reason: "spam", details: "", status: "open", resolution: "", resolvedBy: null, createdAt: new Date(), resolvedAt: null };

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("CFOP_ADMIN_EMAILS", ` ${ADMIN_EMAIL.toUpperCase()} , mod@example.com`);
  mocked.findReport.mockResolvedValue(openReport as never);
  mocked.reportTargetPreviews.mockResolvedValue(() => ({ author: author(9), text: "mua hàng đi", hiddenAt: null, postId: 5, gone: false }));
  mocked.findSocialAccountForAdmin.mockResolvedValue({ ...author(9), email: "someone@example.com" } as never);
  mocked.listCfopIdentities.mockResolvedValue([]);
  mocked.resolveReportsFor.mockResolvedValue([]);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("quyền quản trị", () => {
  it("đọc danh sách email từ biến môi trường, không phân biệt hoa thường", () => {
    expect([...communityAdminEmails()]).toEqual([ADMIN_EMAIL, "mod@example.com"]);
    expect(isCommunityAdminEmail(" Admin@Example.com ")).toBe(true);
    expect(isCommunityAdminEmail("someone@example.com")).toBe(false);
    expect(communityAdminEmails("").size).toBe(0);
  });

  it("người thường bị chặn ở mọi thủ tục quản trị", async () => {
    await expect(caller(2, "someone@example.com").admin.openCount()).rejects.toThrow("Bạn không có quyền vào trang quản trị.");
    await expect(caller(2, "someone@example.com").admin.resolve({ reportId: 7, action: "dismiss" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocked.resolveReportsFor).not.toHaveBeenCalled();
  });

  it("email Google hay Facebook đã liên kết cũng tính là quản trị viên", async () => {
    // Email chính của tài khoản là email WCA, còn email quản trị là Gmail đã liên kết.
    mocked.listCfopIdentities.mockResolvedValue([{ provider: "google", email: "Admin@Example.com", createdAt: new Date() }] as never);
    mocked.countOpenReports.mockResolvedValue(2 as never);
    const wcaOnly = caller(4, "cuber@wca.example");
    await expect(wcaOnly.admin.openCount()).resolves.toEqual({ count: 2 });
    await expect(wcaOnly.cfopAccount.me()).resolves.toMatchObject({ id: 4, isAdmin: true });
    expect(mocked.listCfopIdentities).toHaveBeenCalledWith(4);
  });

  it("email chính trùng thì không cần xem email liên kết", async () => {
    await expect(caller(1, ADMIN_EMAIL).cfopAccount.me()).resolves.toMatchObject({ isAdmin: true });
    await expect(caller(2, "someone@example.com").cfopAccount.me()).resolves.toMatchObject({ isAdmin: false });
    expect(mocked.listCfopIdentities).toHaveBeenCalledTimes(1);
  });

  it("không khoá được người có email quản trị đã liên kết", async () => {
    mocked.listCfopIdentities.mockResolvedValue([{ provider: "facebook", email: "mod@example.com", createdAt: new Date() }] as never);
    await expect(caller(1, ADMIN_EMAIL).admin.lockAccount({ accountId: 9 })).rejects.toThrow("Không thể khoá tài khoản quản trị.");
    expect(mocked.lockAccount).not.toHaveBeenCalled();
  });

  it("mọi thông báo lỗi mới đều có bản dịch", () => {
    for (const message of [ACCOUNT_LOCKED_MESSAGE, "Bạn không có quyền vào trang quản trị.", "Không thể khoá tài khoản quản trị."])
      expect(serverMessageKeys[message]).toBeTruthy();
  });
});

describe("xử lý báo cáo", () => {
  it("kèm người báo cáo và nội dung bị báo cáo", async () => {
    mocked.listReports.mockResolvedValue([openReport, { ...openReport, id: 8, reporterId: null }] as never);
    mocked.reportersById.mockResolvedValue(new Map([[3, author(3)]]) as never);
    const rows = await caller(1, ADMIN_EMAIL).admin.reports({ status: "open" });
    expect(mocked.reportersById).toHaveBeenCalledWith([3]);
    expect(rows[0]?.reporter?.id).toBe(3);
    expect(rows[1]?.reporter).toBeNull();
    expect(rows[0]?.target.text).toBe("mua hàng đi");
  });

  it("bỏ qua chỉ đóng báo cáo", async () => {
    await caller(1, ADMIN_EMAIL).admin.resolve({ reportId: 7, action: "dismiss" });
    expect(mocked.setContentHidden).not.toHaveBeenCalled();
    expect(mocked.lockAccount).not.toHaveBeenCalled();
    expect(mocked.resolveReportsFor).toHaveBeenCalledWith("comment", 40, 1, "dismiss");
  });

  it("bỏ qua báo cáo về nội dung đã tự ẩn thì hiện lại và báo cho từng người báo cáo", async () => {
    mocked.reportTargetPreviews.mockResolvedValue(() => ({ author: author(9), text: "mua hàng đi", hiddenAt: new Date(), postId: 5, gone: false }));
    mocked.resolveReportsFor.mockResolvedValue([
      { id: 7, reporterId: 3, autoHidden: true },
      { id: 8, reporterId: 4, autoHidden: true },
      { id: 9, reporterId: null, autoHidden: true },
    ]);
    await caller(1, ADMIN_EMAIL).admin.resolve({ reportId: 7, action: "dismiss" });
    expect(mocked.setContentHidden).toHaveBeenCalledWith("comment", 40, false);
    expect(queueNotification).toHaveBeenCalledTimes(2);
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({
      kind: "report_done",
      actorId: 1,
      recipients: [3],
      refId: 7,
      snippet: "mua hàng đi",
      ref: { report: { targetType: "comment", resolution: "dismiss" } },
    }));
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({ recipients: [4], refId: 8 }));
  });

  it("bỏ qua báo cáo bình thường thì không đụng tới nội dung", async () => {
    mocked.resolveReportsFor.mockResolvedValue([{ id: 7, reporterId: 3, autoHidden: false }]);
    await caller(1, ADMIN_EMAIL).admin.resolve({ reportId: 7, action: "dismiss" });
    expect(mocked.setContentHidden).not.toHaveBeenCalled();
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({ recipients: [3], ref: { report: { targetType: "comment", resolution: "dismiss" } } }));
  });

  it("giữ ẩn nội dung đã tự ẩn và báo người báo cáo là đã gỡ", async () => {
    mocked.resolveReportsFor.mockResolvedValue([{ id: 7, reporterId: 3, autoHidden: true }]);
    await caller(1, ADMIN_EMAIL).admin.resolve({ reportId: 7, action: "hide" });
    expect(mocked.setContentHidden).toHaveBeenCalledWith("comment", 40, true);
    expect(mocked.setContentHidden).not.toHaveBeenCalledWith("comment", 40, false);
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({ recipients: [3], ref: { report: { targetType: "comment", resolution: "hide" } } }));
  });

  it("ẩn bình luận rồi đóng mọi báo cáo về nó", async () => {
    await caller(1, ADMIN_EMAIL).admin.resolve({ reportId: 7, action: "hide" });
    expect(mocked.setContentHidden).toHaveBeenCalledWith("comment", 40, true);
    expect(mocked.resolveReportsFor).toHaveBeenCalledWith("comment", 40, 1, "hide");
  });

  it("ẩn tin nhắn và báo cho những người trong cuộc trò chuyện để màn hình cập nhật", async () => {
    mocked.findReport.mockResolvedValue({ ...openReport, targetType: "message", targetId: 77 } as never);
    mocked.reportTargetPreviews.mockResolvedValue(() => ({ author: author(9), text: "mua acc không", hiddenAt: null, postId: null, chatGroup: "CLB Hà Nội", conversationId: 12, gone: false }));
    mocked.findConversation.mockResolvedValue({ id: 12, kind: "group", accountA: null, accountB: null, groupId: 3 });
    mocked.conversationAudience.mockResolvedValue([9, 3]);
    const events: unknown[] = [];
    const stop = subscribeChatEvents(3, event => events.push(event));
    try {
      await caller(1, ADMIN_EMAIL).admin.resolve({ reportId: 7, action: "hide" });
    } finally {
      stop();
    }
    expect(mocked.setContentHidden).toHaveBeenCalledWith("message", 77, true);
    expect(mocked.resolveReportsFor).toHaveBeenCalledWith("message", 77, 1, "hide");
    expect(events).toEqual([expect.objectContaining({ type: "message", conversationId: 12 })]);

    await caller(1, ADMIN_EMAIL).admin.unhide({ targetType: "message", targetId: 77 });
    expect(mocked.setContentHidden).toHaveBeenCalledWith("message", 77, false);
  });

  it("tin đã thu hồi mà không vi phạm thì xoá hẳn, không trích lại nội dung cho người báo cáo", async () => {
    mocked.findReport.mockResolvedValue({ ...openReport, targetType: "message", targetId: 78 } as never);
    mocked.reportTargetPreviews.mockResolvedValue(() => ({ author: author(9), text: "lời đã thu hồi", hiddenAt: null, recalledAt: new Date(), postId: null, chatGroup: null, conversationId: 12, gone: false }));
    mocked.resolveReportsFor.mockResolvedValue([{ id: 7, reporterId: 3, autoHidden: false }]);
    await caller(1, ADMIN_EMAIL).admin.resolve({ reportId: 7, action: "dismiss" });
    expect(mocked.purgeRecalledMessage).toHaveBeenCalledWith(78);
    expect(queueNotification).toHaveBeenCalledWith(expect.objectContaining({ recipients: [3], snippet: "" }));
  });

  it("ẩn tin đã thu hồi thì giữ lại nội dung làm bằng chứng", async () => {
    mocked.findReport.mockResolvedValue({ ...openReport, targetType: "message", targetId: 78 } as never);
    mocked.reportTargetPreviews.mockResolvedValue(() => ({ author: author(9), text: "lời đã thu hồi", hiddenAt: null, recalledAt: new Date(), postId: null, chatGroup: null, conversationId: 12, gone: false }));
    mocked.findConversation.mockResolvedValue({ id: 12, kind: "direct", accountA: 3, accountB: 9, groupId: null });
    mocked.conversationAudience.mockResolvedValue([9, 3]);
    await caller(1, ADMIN_EMAIL).admin.resolve({ reportId: 7, action: "hide" });
    expect(mocked.purgeRecalledMessage).not.toHaveBeenCalled();
  });

  it("không ẩn được một tài khoản hay một nhóm", async () => {
    mocked.findReport.mockResolvedValue({ ...openReport, targetType: "group" } as never);
    await expect(caller(1, ADMIN_EMAIL).admin.resolve({ reportId: 7, action: "hide" })).rejects.toThrow("Chỉ ẩn được bài viết, bình luận và tin nhắn.");
    expect(mocked.resolveReportsFor).not.toHaveBeenCalled();
  });

  it("khoá người viết và đóng cả báo cáo về tài khoản đó", async () => {
    await caller(1, ADMIN_EMAIL).admin.resolve({ reportId: 7, action: "lock", reason: "  " });
    expect(mocked.lockAccount).toHaveBeenCalledWith(9, "");
    expect(mocked.resolveReportsFor).toHaveBeenCalledWith("account", 9, 1, "lock");
    expect(mocked.resolveReportsFor).toHaveBeenCalledWith("comment", 40, 1, "lock");
  });

  it("không khoá được quản trị viên khác hay chính mình", async () => {
    mocked.findSocialAccountForAdmin.mockResolvedValue({ ...author(9), email: "mod@example.com" } as never);
    await expect(caller(1, ADMIN_EMAIL).admin.lockAccount({ accountId: 9 })).rejects.toThrow("Không thể khoá tài khoản quản trị.");
    await expect(caller(1, ADMIN_EMAIL).admin.lockAccount({ accountId: 1 })).rejects.toThrow("Không thể khoá tài khoản quản trị.");
    expect(mocked.lockAccount).not.toHaveBeenCalled();
  });

  it("báo cáo không còn thì báo lỗi", async () => {
    mocked.findReport.mockResolvedValue(null);
    await expect(caller(1, ADMIN_EMAIL).admin.resolve({ reportId: 99, action: "dismiss" })).rejects.toThrow("Không tìm thấy báo cáo này.");
  });
});

describe("mở khoá và hiện lại", () => {
  it("mở khoá tài khoản", async () => {
    mocked.findAccountLock.mockResolvedValue({ lockedAt: new Date(), lockReason: "spam" });
    await caller(1, ADMIN_EMAIL).admin.unlockAccount({ accountId: 9 });
    expect(mocked.unlockAccount).toHaveBeenCalledWith(9);
  });

  it("hiện lại bài đã ẩn", async () => {
    await caller(1, ADMIN_EMAIL).admin.unhide({ targetType: "post", targetId: 5 });
    expect(mocked.setContentHidden).toHaveBeenCalledWith("post", 5, false);
  });
});

describe("đăng nhập khi bị khoá", () => {
  it("chặn mở phiên mới", async () => {
    mocked.findAccountLock.mockResolvedValue({ lockedAt: new Date(), lockReason: "" });
    await expect(assertAccountNotLocked(9)).rejects.toThrow(ACCOUNT_LOCKED_MESSAGE);
    mocked.findAccountLock.mockResolvedValue({ lockedAt: null, lockReason: "" });
    await expect(assertAccountNotLocked(9)).resolves.toBeUndefined();
  });
});
