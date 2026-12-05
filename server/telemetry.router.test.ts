import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";

function caller() {
  const res = { setHeader: vi.fn() };
  return appRouter.createCaller({ req: { headers: {}, socket: { remoteAddress: "203.0.113.9" } }, res, cfopAccount: null } as never);
}

afterEach(() => vi.restoreAllMocks());

describe("telemetry.report", () => {
  it("logs one rated line per vital and no address", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    await caller().telemetry.report({ kind: "vital", route: "/timer", name: "LCP", value: 3200, mobile: true });
    const line = String(log.mock.calls[0][0]);
    expect(line).toContain('"rating":"needs-improvement"');
    expect(line).not.toContain("203.0.113.9");
  });

  it("rejects routes that could carry identifiers and oversize values", async () => {
    await expect(caller().telemetry.report({ kind: "vital", route: "/rooms/ABC", name: "LCP", value: 1, mobile: false })).rejects.toThrow();
    await expect(caller().telemetry.report({ kind: "vital", route: "/", name: "CLS", value: 1e9, mobile: false })).rejects.toThrow();
    await expect(caller().telemetry.report({ kind: "error", route: "/", message: "x".repeat(300) })).rejects.toThrow();
  });
});
