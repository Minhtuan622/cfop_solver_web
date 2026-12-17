import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { WRITE_RATE_LIMIT, authRateLimiter, publicProcedure, router } from "./_core/trpc";

const testRouter = router({
  write: publicProcedure.mutation(() => "ok"),
  read: publicProcedure.query(() => "ok"),
});

function makeContext(address: string, accountId?: number) {
  return {
    cfopAccount: accountId ? { id: accountId } : null,
    user: null,
    req: { headers: {}, socket: { remoteAddress: address } },
    res: { setHeader: vi.fn() },
  } as unknown as TrpcContext;
}

describe("trần chung cho thao tác ghi", () => {
  beforeEach(() => authRateLimiter.reset());

  it("chặn mutation sau khi một địa chỉ vượt trần, query thì không", async () => {
    const caller = testRouter.createCaller(makeContext("198.51.100.20"));
    for (let i = 0; i < WRITE_RATE_LIMIT.limit; i++) await caller.write();
    await expect(caller.write()).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    await expect(caller.read()).resolves.toBe("ok");
  });

  it("địa chỉ khác vẫn ghi được", async () => {
    const a = testRouter.createCaller(makeContext("198.51.100.21"));
    for (let i = 0; i < WRITE_RATE_LIMIT.limit; i++) await a.write();
    const b = testRouter.createCaller(makeContext("198.51.100.22"));
    await expect(b.write()).resolves.toBe("ok");
  });

  it("một tài khoản đổi địa chỉ liên tục vẫn bị tính chung", async () => {
    for (let i = 0; i < WRITE_RATE_LIMIT.limit; i++) {
      await testRouter.createCaller(makeContext(`192.0.2.${i % 250}`, 4242)).write();
    }
    await expect(testRouter.createCaller(makeContext("192.0.2.251", 4242)).write()).rejects.toMatchObject({
      code: "TOO_MANY_REQUESTS",
    });
  });
});
