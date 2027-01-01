import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const store = vi.hoisted(() => new Map<string, { enabled: boolean; updatedAt: number; updatedBy: number }>());

vi.mock("./db/siteFeatures", () => ({
  listSiteFeatureRows: vi.fn(async () => [...store].map(([feature, row]) => ({ feature, ...row }))),
  saveSiteFeature: vi.fn(async (feature: string, enabled: boolean, updatedBy: number, updatedAt: number) => {
    store.set(feature, { enabled, updatedAt, updatedBy });
  }),
}));
vi.mock("./db/adminAccess", () => ({
  findAccountsByAnyEmail: vi.fn(async () => [
    { id: 1, displayName: "Chủ", email: "owner@example.com", provider: "primary" },
    { id: 1, displayName: "Chủ", email: "owner@example.com", provider: "google" },
  ]),
}));
vi.mock("./db", async () => {
  const actual = await vi.importActual<Record<string, unknown>>("./db");
  return {
    ...Object.fromEntries(Object.entries(actual).map(([key, value]) => [key, typeof value === "function" ? vi.fn() : value])),
    listCfopIdentities: vi.fn(async () => []),
    findCfopAccountByEmail: vi.fn(async () => undefined),
    findCfopIdentity: vi.fn(async () => null),
  };
});

import { appRouter } from "./routers";
import * as db from "./db";
import { resolveOAuthAccount } from "./routers/account";
import { maskEmail } from "./services/adminAccess";
import { clearSiteFeatureCache, FEATURE_OFF_MESSAGE, SIGNUP_CLOSED_MESSAGE } from "./services/siteFeatures";
import { featureOfPage, featuresOfProcedure, SITE_FEATURES } from "../shared/siteFeatures";

const OWNER = "owner@example.com";
let address = 0;

function caller(account: { id: number; email: string } | null) {
  address += 1;
  return appRouter.createCaller({
    cfopAccount: account,
    req: { headers: {}, socket: { remoteAddress: `10.9.0.${address}` } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext);
}
const owner = () => caller({ id: 1, email: OWNER });
const member = () => caller({ id: 2, email: "member@example.com" });

beforeEach(() => {
  vi.clearAllMocks();
  store.clear();
  clearSiteFeatureCache();
  vi.stubEnv("CFOP_ADMIN_EMAILS", OWNER);
});
afterEach(() => vi.unstubAllEnvs());

describe("công tắc tính năng", () => {
  it("mặc định mọi tính năng đều bật", async () => {
    await expect(caller(null).features.disabled()).resolves.toEqual([]);
    await expect(owner().admin.features()).resolves.toEqual(SITE_FEATURES.map(feature => ({ feature, enabled: true, updatedAt: null })));
  });

  it("chỉ quyền cao nhất xem và đổi được công tắc", async () => {
    await expect(member().admin.features()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(member().admin.setFeature({ feature: "chat", enabled: false })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(null).admin.setFeature({ feature: "chat", enabled: false })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(member().admin.permissions()).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(store.size).toBe(0);
  });

  it("tắt thì máy chủ chặn ngay mọi người, kể cả chủ web, bật lại thì dùng được", async () => {
    await owner().admin.setFeature({ feature: "chat", enabled: false });
    await expect(caller(null).features.disabled()).resolves.toEqual(["chat"]);
    for (const who of [member(), owner()]) {
      await expect(who.chat.unreadCount()).rejects.toMatchObject({ code: "FORBIDDEN", message: FEATURE_OFF_MESSAGE });
    }
    await owner().admin.setFeature({ feature: "chat", enabled: true });
    await member().chat.unreadCount();
    expect(db.countUnreadConversations).toHaveBeenCalledWith(2);
  });

  it("tắt phòng thi đấu thì khách không có tài khoản cũng không vào được", async () => {
    await owner().admin.setFeature({ feature: "rooms", enabled: false });
    await expect(caller(null).competition.guestJoin({ code: "ABC123", nickname: "Khách" }))
      .rejects.toMatchObject({ code: "FORBIDDEN", message: FEATURE_OFF_MESSAGE });
    await expect(caller(null).competition.preview({ code: "ABC123" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("đóng đăng ký thì không tạo tài khoản mới bằng mật khẩu hay Google", async () => {
    await owner().admin.setFeature({ feature: "signup", enabled: false });
    await expect(caller(null).cfopAccount.register({ email: "new@example.com", password: "mat-khau-du-dai-123", displayName: "Mới" }))
      .rejects.toMatchObject({ message: SIGNUP_CLOSED_MESSAGE });
    await expect(resolveOAuthAccount("google", { subject: "s1", email: "new@example.com", name: "Mới" } as never))
      .rejects.toMatchObject({ message: SIGNUP_CLOSED_MESSAGE });
    expect(db.createCfopAccount).not.toHaveBeenCalled();
  });

  it("không cho đăng ký bằng mật khẩu vào email quản trị", async () => {
    await expect(caller(null).cfopAccount.register({ email: OWNER.toUpperCase(), password: "mat-khau-du-dai-123", displayName: "Kẻ lạ" }))
      .rejects.toMatchObject({ code: "CONFLICT" });
    expect(db.createCfopAccount).not.toHaveBeenCalled();
  });

  it("trang quyền cho biết tài khoản đang xem có quyền nhờ đâu", async () => {
    await expect(owner().admin.permissions()).resolves.toMatchObject({
      accountId: 1,
      mine: [{ email: OWNER, via: ["primary", "google"] }],
      holders: [{ email: OWNER, accounts: [{ id: 1, via: ["primary", "google"] }] }],
    });
    expect(maskEmail(OWNER)).toBe("ow***@example.com");
  });

  it("gán đúng thủ tục và trang cho từng tính năng", () => {
    expect(featuresOfProcedure("daily.talk")).toEqual(["community", "daily"]);
    expect(featuresOfProcedure("competition.create")).toEqual(["rooms"]);
    expect(featuresOfProcedure("competition.leaderboard")).toEqual([]);
    expect(featuresOfProcedure("awards.addNominee")).toEqual([]);
    expect(featuresOfProcedure("social.follow")).toEqual(["community"]);
    expect(featuresOfProcedure("social.unfollow")).toEqual([]);
    expect(featuresOfProcedure("admin.setFeature")).toEqual([]);
    expect(featureOfPage("/community/chat/3")).toBe("chat");
    expect(featureOfPage("/community/g/3")).toBe("community");
    expect(featureOfPage("/rooms/ABC")).toBe("rooms");
    expect(featureOfPage("/competition")).toBeNull();
    expect(featureOfPage("/settings")).toBeNull();
  });

  it("mỗi mẫu trong danh sách thủ tục đều khớp một thủ tục có thật", () => {
    const paths = Object.keys(appRouter._def.procedures);
    for (const feature of SITE_FEATURES) {
      expect(paths.some(path => featuresOfProcedure(path).includes(feature)), feature).toBe(true);
    }
  });
});
