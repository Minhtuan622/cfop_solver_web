import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  findCfopIdentity: vi.fn(),
  findCfopAccountById: vi.fn(),
  listCfopIdentities: vi.fn(),
  unlinkCfopIdentity: vi.fn(),
  deleteCfopAccount: vi.fn(),
}));
vi.mock("./db", () => db);

import {
  deleteFacebookUserData,
  parseFacebookSignedRequest,
} from "./services/facebookDataDeletion";

const SECRET = "app-secret";
const b64url = (value: Buffer | string) =>
  Buffer.from(value)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

function sign(payload: object, secret = SECRET) {
  const body = b64url(JSON.stringify(payload));
  const signature = b64url(createHmac("sha256", secret).update(body).digest());
  return `${signature}.${body}`;
}

beforeEach(() => {
  for (const fn of Object.values(db)) fn.mockReset();
});

describe("parseFacebookSignedRequest", () => {
  it("đọc user_id khi chữ ký đúng", () => {
    expect(
      parseFacebookSignedRequest(
        sign({ algorithm: "HMAC-SHA256", user_id: "1234567890" }),
        SECRET
      )
    ).toEqual({ user_id: "1234567890" });
  });

  it("từ chối chữ ký sai, payload bị sửa, thuật toán lạ hoặc chưa cấu hình secret", () => {
    const valid = sign({ algorithm: "HMAC-SHA256", user_id: "1" });
    expect(
      parseFacebookSignedRequest(
        sign({ algorithm: "HMAC-SHA256", user_id: "1" }, "other"),
        SECRET
      )
    ).toBeNull();
    expect(
      parseFacebookSignedRequest(
        `${valid.split(".")[0]}.${b64url(JSON.stringify({ algorithm: "HMAC-SHA256", user_id: "2" }))}`,
        SECRET
      )
    ).toBeNull();
    expect(
      parseFacebookSignedRequest(
        sign({ algorithm: "none", user_id: "1" }),
        SECRET
      )
    ).toBeNull();
    expect(parseFacebookSignedRequest(valid, "")).toBeNull();
    expect(parseFacebookSignedRequest("garbage", SECRET)).toBeNull();
  });
});

describe("deleteFacebookUserData", () => {
  const createdAt = new Date("2026-12-01T10:00:00Z");

  it("không có liên kết thì không làm gì", async () => {
    db.findCfopIdentity.mockResolvedValue(null);
    expect(await deleteFacebookUserData("1")).toBe("none");
    expect(db.deleteCfopAccount).not.toHaveBeenCalled();
    expect(db.unlinkCfopIdentity).not.toHaveBeenCalled();
  });

  it("xóa hẳn tài khoản sinh ra từ lần đăng nhập Facebook và không có cách đăng nhập khác", async () => {
    db.findCfopIdentity.mockResolvedValue({ accountId: 7, createdAt });
    db.findCfopAccountById.mockResolvedValue({ id: 7, createdAt, wcaId: null });
    db.listCfopIdentities.mockResolvedValue([{ provider: "facebook" }]);
    expect(await deleteFacebookUserData("1")).toBe("account-deleted");
    expect(db.deleteCfopAccount).toHaveBeenCalledWith(7);
  });

  it("chỉ gỡ liên kết Facebook khi tài khoản có sẵn từ trước hoặc còn đăng nhập bằng Google/WCA", async () => {
    db.findCfopIdentity.mockResolvedValue({ accountId: 7, createdAt });
    db.listCfopIdentities.mockResolvedValue([{ provider: "facebook" }]);
    db.findCfopAccountById.mockResolvedValue({
      id: 7,
      createdAt: new Date("2026-01-01T00:00:00Z"),
      wcaId: null,
    });
    expect(await deleteFacebookUserData("1")).toBe("unlinked");

    db.findCfopAccountById.mockResolvedValue({
      id: 7,
      createdAt,
      wcaId: "2019NGUY01",
    });
    expect(await deleteFacebookUserData("1")).toBe("unlinked");

    db.findCfopAccountById.mockResolvedValue({ id: 7, createdAt, wcaId: null });
    db.listCfopIdentities.mockResolvedValue([
      { provider: "facebook" },
      { provider: "google" },
    ]);
    expect(await deleteFacebookUserData("1")).toBe("unlinked");

    expect(db.deleteCfopAccount).not.toHaveBeenCalled();
    expect(db.unlinkCfopIdentity).toHaveBeenCalledTimes(3);
    expect(db.unlinkCfopIdentity).toHaveBeenCalledWith(7, "facebook");
  });
});
