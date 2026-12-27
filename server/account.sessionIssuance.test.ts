import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { AccountSessionUnavailableError } from "./db/accountSessionError";

const mocks = vi.hoisted(() => ({ issue: vi.fn(), lock: vi.fn() }));
vi.mock("./db", () => ({
  createCfopAccountSession: mocks.issue,
  findAccountLock: mocks.lock,
  findCfopAccountBySessionHash: vi.fn(),
  revokeCfopAccountSession: vi.fn(),
  listCfopIdentities: vi.fn(),
}));
import { createCfopAccountBrowserSession, NATIVE_SESSION_HEADER } from "./services/cfopAccountAuth";

describe("account session write-side eligibility", () => {
  const req = { headers: { "x-cfop-client": "native" }, protocol: "http" } as unknown as Request;
  const response = () => ({ cookie: vi.fn(), setHeader: vi.fn() });
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.lock.mockResolvedValue({ lockedAt: null });
    mocks.issue.mockResolvedValue(undefined);
  });

  it("maps lock committed after precheck to the existing account locked error, no token emitted", async () => {
    const res = response();
    mocks.issue.mockRejectedValue(new AccountSessionUnavailableError("ACCOUNT_LOCKED"));
    await expect(createCfopAccountBrowserSession(req, res as unknown as Response, 1))
      .rejects.toMatchObject({ code: "FORBIDDEN", message: "Tài khoản này đã bị khoá vì vi phạm quy định cộng đồng." });
    expect(res.cookie).not.toHaveBeenCalled();
    expect(res.setHeader).not.toHaveBeenCalled();
  });
  it("maps erased account after precheck to existing unauthorized error, no token emitted", async () => {
    const res = response();
    mocks.issue.mockRejectedValue(new AccountSessionUnavailableError("ACCOUNT_MISSING"));
    await expect(createCfopAccountBrowserSession(req, res as unknown as Response, 1))
      .rejects.toMatchObject({ code: "UNAUTHORIZED", message: "CFOP_ACCOUNT_REQUIRED" });
    expect(res.cookie).not.toHaveBeenCalled();
    expect(res.setHeader).not.toHaveBeenCalled();
  });
  it("emits browser and native tokens only after issuance commits", async () => {
    const res = response();
    let finish!: () => void;
    let entered!: () => void;
    const ready = new Promise<void>(resolve => { entered = resolve; });
    mocks.issue.mockImplementation(() => new Promise<void>(resolve => { finish = resolve; entered(); }));
    const work = createCfopAccountBrowserSession(req, res as unknown as Response, 1);
    await ready;
    expect(res.cookie).not.toHaveBeenCalled();
    expect(res.setHeader).not.toHaveBeenCalled();
    finish();
    const token = await work;
    expect(res.cookie).toHaveBeenCalledWith("cfop_account_session", token, expect.objectContaining({ httpOnly: true }));
    expect(res.setHeader).toHaveBeenCalledWith(NATIVE_SESSION_HEADER, token);
  });
});
