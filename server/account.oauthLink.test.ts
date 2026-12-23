import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  findCfopIdentity: vi.fn(),
  findCfopAccountByEmail: vi.fn(),
  listCfopIdentities: vi.fn(),
  linkCfopIdentity: vi.fn(),
  createCfopAccount: vi.fn(),
}));
vi.mock("./db", () => db);

import { resolveOAuthAccount } from "./routers/account";

const identity = { subject: "sub-1", email: "owner@example.com", name: "Owner" };

describe("Google/Facebook sign-in for an email that already has an account", () => {
  beforeEach(() => {
    Object.values(db).forEach(fn => fn.mockReset());
    db.findCfopIdentity.mockResolvedValue(null);
    db.findCfopAccountByEmail.mockResolvedValue({ id: 3 });
  });

  it("does not join a password account nobody has proven", async () => {
    db.listCfopIdentities.mockResolvedValue([]);
    await expect(resolveOAuthAccount("google", identity)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(db.linkCfopIdentity).not.toHaveBeenCalled();
  });

  it("still joins when the same email was confirmed by another provider", async () => {
    db.listCfopIdentities.mockResolvedValue([{ provider: "google", email: "Owner@example.com" }]);
    await expect(resolveOAuthAccount("facebook", identity)).resolves.toBe(3);
    expect(db.linkCfopIdentity).toHaveBeenCalledWith(3, "facebook", "sub-1", "owner@example.com");
  });
});
