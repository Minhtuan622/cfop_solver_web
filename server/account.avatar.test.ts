import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", () => ({
  findCfopAccountByEmail: vi.fn(),
  findCfopAccountPublicById: vi.fn(),
  saveCfopAccountAvatar: vi.fn(),
  deleteCfopAccountAvatar: vi.fn(),
}));

import { appRouter } from "./routers";
import { deleteCfopAccountAvatar, saveCfopAccountAvatar } from "./db";
import { AVATAR_IMAGE_MAX_BYTES, checkAvatarImage, decodeAvatarDataUrl } from "./services/avatarImage";

let address = 0;
function makeContext(signedIn = true) {
  address += 1;
  return {
    cfopAccount: signedIn ? { id: 42, email: "cuber@example.com", displayName: "Cuber" } : null,
    user: null,
    req: { headers: {}, socket: { remoteAddress: `198.51.100.${address}` } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext;
}

const PNG_HEADER = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const png = `data:image/png;base64,${Buffer.from([...PNG_HEADER, 1, 2, 3, 4]).toString("base64")}`;

describe("ảnh đại diện tự tải lên", () => {
  beforeEach(() => vi.clearAllMocks());

  it("chỉ nhận ảnh raster thật, từ chối SVG và nội dung giả", () => {
    expect(checkAvatarImage(png)).toMatchObject({ ok: true, mime: "image/png" });
    expect(checkAvatarImage("data:image/svg+xml;base64,PHN2Zz4=")).toEqual({ ok: false, reason: "invalid" });
    const fake = `data:image/png;base64,${Buffer.from("<html>").toString("base64")}`;
    expect(checkAvatarImage(fake)).toEqual({ ok: false, reason: "invalid" });
  });

  it("từ chối ảnh quá 256 KB", () => {
    const big = `data:image/png;base64,${Buffer.from([...PNG_HEADER, ...new Array(AVATAR_IMAGE_MAX_BYTES)]).toString("base64")}`;
    expect(checkAvatarImage(big)).toEqual({ ok: false, reason: "tooLarge" });
  });

  it("giải mã data URL về byte đúng", () => {
    const decoded = decodeAvatarDataUrl(png);
    expect(decoded?.mime).toBe("image/png");
    expect([...(decoded?.bytes ?? [])].slice(0, 8)).toEqual(PNG_HEADER);
    expect(decodeAvatarDataUrl("data:text/html;base64,AAAA")).toBeNull();
  });

  it("lưu ảnh cho đúng tài khoản đang đăng nhập và trả URL kèm mốc", async () => {
    vi.mocked(saveCfopAccountAvatar).mockResolvedValue(1234);
    const result = await appRouter.createCaller(makeContext()).cfopAccount.avatar.save({ image: png });
    expect(saveCfopAccountAvatar).toHaveBeenCalledWith(42, png);
    expect(result).toEqual({ avatarUrl: "/api/avatar/42?v=1234" });
  });

  it("từ chối ảnh sai định dạng và người chưa đăng nhập", async () => {
    await expect(
      appRouter.createCaller(makeContext()).cfopAccount.avatar.save({ image: "data:image/svg+xml;base64,PHN2Zz4=" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(appRouter.createCaller(makeContext(false)).cfopAccount.avatar.save({ image: png })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(saveCfopAccountAvatar).not.toHaveBeenCalled();
  });

  it("xóa ảnh về ảnh WCA", async () => {
    await appRouter.createCaller(makeContext()).cfopAccount.avatar.remove();
    expect(deleteCfopAccountAvatar).toHaveBeenCalledWith(42);
  });
});
