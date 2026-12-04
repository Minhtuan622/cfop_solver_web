import { describe, expect, it } from "vitest";
// @ts-expect-error script .mjs không có khai báo kiểu
import { assertLocalDatabase, demoAccounts, makeRng, randomScramble, solveMs, DEMO_DOMAIN } from "../scripts/seed-demo.mjs";

describe("seed-demo", () => {
  it("từ chối máy chủ không phải local", () => {
    expect(() => assertLocalDatabase("mysql://u:p@db.railway.internal/app")).toThrow(/không phải local/);
    expect(() => assertLocalDatabase("mysql://u:p@127.0.0.1:3307/app")).not.toThrow();
  });
  it("RNG và tài khoản lặp lại được, mọi email có tiền tố demo", () => {
    const a = demoAccounts(5, makeRng(1));
    const b = demoAccounts(5, makeRng(1));
    expect(a).toEqual(b);
    expect(a.every((p: { email: string }) => p.email.endsWith(`@${DEMO_DOMAIN}`))).toBe(true);
  });
  it("scramble và thời gian hợp lệ", () => {
    const rng = makeRng(7);
    expect(randomScramble(rng).split(" ")).toHaveLength(20);
    for (let i = 0; i < 50; i += 1) expect(solveMs(rng, 1, "333")).toBeGreaterThanOrEqual(900);
  });
});
