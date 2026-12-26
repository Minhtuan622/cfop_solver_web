import { describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { nativeCors } from "./_core/nativeCors";

function run(origin: string | undefined, method = "POST") {
  const headers: Record<string, string> = {};
  const res = {
    setHeader: (k: string, v: string) => { headers[k] = v; },
    status: vi.fn().mockReturnThis(),
    end: vi.fn(),
  } as unknown as Response;
  const next = vi.fn();
  nativeCors()({ headers: { origin }, method } as unknown as Request, res, next);
  return { headers, next, res };
}

describe("nativeCors", () => {
  it("mở cho origin của app và trả lời preflight", () => {
    const { headers, next, res } = run("https://localhost", "OPTIONS");
    expect(headers["Access-Control-Allow-Origin"]).toBe("https://localhost");
    expect(headers["Access-Control-Allow-Credentials"]).toBeUndefined();
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(204);
  });
  it("cho phép mọi header app gửi, kể cả khi thân đã nén", () => {
    const allowed = run("capacitor://localhost", "OPTIONS").headers["Access-Control-Allow-Headers"].split(",");
    expect(allowed).toEqual(expect.arrayContaining(["authorization", "content-type", "content-encoding", "x-cfop-client", "trpc-accept"]));
  });
  it("không mở cho origin lạ", () => {
    const { headers, next } = run("https://evil.example");
    expect(headers["Access-Control-Allow-Origin"]).toBeUndefined();
    expect(next).toHaveBeenCalled();
  });
});
