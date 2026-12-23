import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";

const db = vi.hoisted(() => ({
  findCfopAccountByWcaId: vi.fn(),
  findCfopAccountByEmail: vi.fn(),
  createCfopAccount: vi.fn(),
  updateCfopAccountWcaId: vi.fn(),
  updateCfopAccountAvatar: vi.fn(),
}));
vi.mock("./db", () => ({
  ...db,
  consumeCfopWcaOauthState: vi.fn(),
  createCfopWcaOauthState: vi.fn(),
}));

import { beginWcaLogin, completeWcaLogin, isWcaLoginCallback, WcaOAuthError } from "./services/wcaOAuth";

const env = { ...process.env };
function mockWca(me: Record<string, unknown>) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) =>
    url.endsWith("/oauth/token")
      ? new Response(JSON.stringify({ access_token: "tok" }))
      : new Response(JSON.stringify({ me }))));
}

beforeEach(() => {
  process.env.WCA_CLIENT_ID = "id";
  process.env.WCA_CLIENT_SECRET = "secret";
  process.env.WCA_OAUTH_REDIRECT_URI = "https://cfop.example/api/wca/oauth/callback";
  Object.values(db).forEach(fn => fn.mockReset());
});
afterEach(() => {
  process.env = { ...env };
  vi.unstubAllGlobals();
});

describe("WCA login", () => {
  it("binds the state to an httpOnly cookie and asks for the email scope", () => {
    const res = { cookie: vi.fn() } as unknown as Response;
    const url = new URL(beginWcaLogin({ headers: {}, protocol: "https" } as unknown as Request, res));
    expect(url.searchParams.get("scope")).toBe("public email");
    const [name, value, options] = (res.cookie as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(url.searchParams.get("state")).toBe(value);
    expect(options).toMatchObject({ httpOnly: true, sameSite: "lax" });
    const req = (cookie: string) => ({ headers: { cookie } }) as unknown as Request;
    expect(isWcaLoginCallback(req(`${name}=${value}`), value)).toBe(true);
    expect(isWcaLoginCallback(req(`${name}=${value}`), "other")).toBe(false);
    expect(isWcaLoginCallback(req(""), value)).toBe(false);
  });

  it("refuses an unconfirmed WCA ID held by an account with another email", async () => {
    mockWca({ id: 7, wca_id: "2016ABCD01", email: "owner@b.c", name: "A" });
    db.findCfopAccountByWcaId.mockResolvedValue({ id: 3, avatarUrl: "", email: "someone@else.c", wcaVerifiedAt: null });
    await expect(completeWcaLogin("code")).rejects.toMatchObject({ code: "UNVERIFIED" });
    expect(db.updateCfopAccountWcaId).not.toHaveBeenCalled();
    expect(db.createCfopAccount).not.toHaveBeenCalled();
  });

  it("confirms an older WCA ID when the WCA email is the account email", async () => {
    mockWca({ id: 7, wca_id: "2016ABCD01", email: "Owner@B.c", name: "A" });
    const account = { id: 3, avatarUrl: "", email: "owner@b.c", wcaVerifiedAt: null };
    db.findCfopAccountByWcaId.mockResolvedValue(account);
    db.updateCfopAccountAvatar.mockResolvedValue(account);
    await completeWcaLogin("code");
    expect(db.updateCfopAccountWcaId).toHaveBeenCalledWith(3, "2016ABCD01");
  });

  it("signs in the account that already owns the verified WCA ID", async () => {
    mockWca({ id: 7, wca_id: "2016ABCD01", email: "a@b.c", name: "A", avatar: { thumb_url: "https://img.wca/a.jpg" } });
    const account = { id: 3, avatarUrl: "", email: "other@b.c", wcaVerifiedAt: new Date() };
    db.findCfopAccountByWcaId.mockResolvedValue(account);
    db.updateCfopAccountAvatar.mockResolvedValue({ ...account, avatarUrl: "https://img.wca/a.jpg" });
    await expect(completeWcaLogin("code")).resolves.toMatchObject({ id: 3, avatarUrl: "https://img.wca/a.jpg" });
    expect(db.updateCfopAccountAvatar).toHaveBeenCalledWith(3, "https://img.wca/a.jpg");
    expect(db.createCfopAccount).not.toHaveBeenCalled();
  });

  it("creates a new account with the WCA ID when nothing matches", async () => {
    mockWca({ id: 7, wca_id: "2016ABCD01", email: "New@B.c", name: "Tuan", avatar: { url: "https://img.wca/n.jpg" } });
    db.findCfopAccountByWcaId.mockResolvedValue(undefined);
    db.findCfopAccountByEmail.mockResolvedValue(undefined);
    db.createCfopAccount.mockResolvedValue({ id: 9 });
    db.updateCfopAccountAvatar.mockResolvedValue({ id: 9, avatarUrl: "https://img.wca/n.jpg" });
    await expect(completeWcaLogin("code")).resolves.toEqual({ id: 9, avatarUrl: "https://img.wca/n.jpg" });
    expect(db.updateCfopAccountAvatar).toHaveBeenCalledWith(9, "https://img.wca/n.jpg");
    expect(db.createCfopAccount).toHaveBeenCalledWith(expect.objectContaining({ email: "new@b.c", displayName: "Tuan" }));
    expect(db.updateCfopAccountWcaId).toHaveBeenCalledWith(9, "2016ABCD01");
  });

  it("never merges into an existing account by email", async () => {
    mockWca({ id: 7, wca_id: "2016ABCD01", email: "a@b.c", name: "A" });
    db.findCfopAccountByWcaId.mockResolvedValue(undefined);
    db.findCfopAccountByEmail.mockResolvedValue({ id: 1 });
    await expect(completeWcaLogin("code")).rejects.toMatchObject({ code: "EMAIL_TAKEN" });
    expect(db.createCfopAccount).not.toHaveBeenCalled();
  });

  it("rejects WCA accounts without a WCA ID", async () => {
    mockWca({ id: 7, wca_id: null, email: "a@b.c", name: "A" });
    await expect(completeWcaLogin("code")).rejects.toBeInstanceOf(WcaOAuthError);
    await expect(completeWcaLogin("code")).rejects.toMatchObject({ code: "NO_WCA_ID" });
  });
});
