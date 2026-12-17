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
  getCfopAccountBackground: vi.fn(),
  getCfopAccountBackgroundUpdatedAt: vi.fn(),
  saveCfopAccountBackground: vi.fn(),
  deleteCfopAccountBackground: vi.fn(),
}));

import { appRouter } from "./routers";
import {
  deleteCfopAccountBackground,
  getCfopAccountBackground,
  getCfopAccountBackgroundUpdatedAt,
  saveCfopAccountBackground,
} from "./db";
import { BACKGROUND_IMAGE_MAX_BYTES, checkBackgroundImage } from "./services/backgroundImage";

let address = 0;
function makeContext(signedIn = true) {
  address += 1;
  return {
    cfopAccount: signedIn ? { id: 42, email: "cuber@example.com", displayName: "Cuber" } : null,
    user: null,
    req: { headers: {}, socket: { remoteAddress: `203.0.113.${address}` } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext;
}

const PNG_HEADER = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const png = `data:image/png;base64,${Buffer.from([...PNG_HEADER, 1, 2, 3, 4]).toString("base64")}`;

describe("ảnh nền theo tài khoản", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("nhận ảnh PNG, JPEG, WebP thật và từ chối thứ khác", () => {
    expect(checkBackgroundImage(png)).toMatchObject({ ok: true, mime: "image/png" });
    const jpeg = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0]).toString("base64")}`;
    expect(checkBackgroundImage(jpeg)).toMatchObject({ ok: true, mime: "image/jpeg" });
    const webp = `data:image/webp;base64,${Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")]).toString("base64")}`;
    expect(checkBackgroundImage(webp)).toMatchObject({ ok: true, mime: "image/webp" });

    // Đuôi khai là PNG nhưng nội dung là HTML.
    const fake = `data:image/png;base64,${Buffer.from("<html>").toString("base64")}`;
    expect(checkBackgroundImage(fake)).toEqual({ ok: false, reason: "invalid" });
    expect(checkBackgroundImage("data:image/svg+xml;base64,PHN2Zz4=")).toEqual({ ok: false, reason: "invalid" });
    expect(checkBackgroundImage("https://example.com/a.png")).toEqual({ ok: false, reason: "invalid" });

    const huge = Buffer.alloc(BACKGROUND_IMAGE_MAX_BYTES + 1);
    Buffer.from(PNG_HEADER).copy(huge);
    expect(checkBackgroundImage(`data:image/png;base64,${huge.toString("base64")}`)).toEqual({ ok: false, reason: "tooLarge" });
  });

  it("lưu ảnh hợp lệ và trả mốc thời gian mới", async () => {
    vi.mocked(saveCfopAccountBackground).mockResolvedValue(1234 as never);
    const caller = appRouter.createCaller(makeContext());
    await expect(caller.cfopAccount.background.save({ image: png })).resolves.toEqual({ updatedAt: 1234 });
    expect(saveCfopAccountBackground).toHaveBeenCalledWith(42, png);
  });

  it("không lưu ảnh giả", async () => {
    const caller = appRouter.createCaller(makeContext());
    const fake = `data:image/png;base64,${Buffer.from("not an image").toString("base64")}`;
    await expect(caller.cfopAccount.background.save({ image: fake })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(saveCfopAccountBackground).not.toHaveBeenCalled();
  });

  it("không gửi lại ảnh khi máy đã có đúng bản đó", async () => {
    vi.mocked(getCfopAccountBackgroundUpdatedAt).mockResolvedValue(500 as never);
    vi.mocked(getCfopAccountBackground).mockResolvedValue({ accountId: 42, image: png, updatedAt: 500 } as never);
    const caller = appRouter.createCaller(makeContext());
    await expect(caller.cfopAccount.background.get({ knownUpdatedAt: 500 })).resolves.toEqual({ updatedAt: 500, image: null });
    await expect(caller.cfopAccount.background.get({ knownUpdatedAt: null })).resolves.toEqual({ updatedAt: 500, image: png });
  });

  it("báo không có ảnh khi tài khoản chưa đặt", async () => {
    vi.mocked(getCfopAccountBackgroundUpdatedAt).mockResolvedValue(null as never);
    vi.mocked(getCfopAccountBackground).mockResolvedValue(null as never);
    const caller = appRouter.createCaller(makeContext());
    await expect(caller.cfopAccount.background.get({ knownUpdatedAt: 10 })).resolves.toEqual({ updatedAt: null, image: null });
  });

  it("xoá ảnh nền của đúng tài khoản", async () => {
    const caller = appRouter.createCaller(makeContext());
    await expect(caller.cfopAccount.background.remove()).resolves.toEqual({ updatedAt: null });
    expect(deleteCfopAccountBackground).toHaveBeenCalledWith(42);
  });

  it("chặn khi chưa đăng nhập", async () => {
    const caller = appRouter.createCaller(makeContext(false));
    await expect(caller.cfopAccount.background.get({ knownUpdatedAt: null })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
