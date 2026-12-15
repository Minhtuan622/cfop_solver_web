import { afterEach, describe, expect, it, vi } from "vitest";
import { bugReportEmailConfigured, sendBugReportEmail } from "./services/bugReportMail";

const report = { category: "timer" as const, title: "Timer does not stop", steps: "Press space then release it", expected: "", environment: null };

describe("bug report email", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("stays off until the key, the sender and the recipient are all set", () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("RESEND_FROM_EMAIL", "CFOP <bugs@example.test>");
    vi.stubEnv("BUG_REPORT_TO_EMAIL", "");
    expect(bugReportEmailConfigured()).toBe(false);
    vi.stubEnv("BUG_REPORT_TO_EMAIL", "owner@example.test");
    expect(bugReportEmailConfigured()).toBe(true);
  });

  it("sends the report to the configured address with the reporter as reply-to", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("RESEND_FROM_EMAIL", "CFOP <bugs@example.test>");
    vi.stubEnv("BUG_REPORT_TO_EMAIL", "owner@example.test");
    const send = vi.fn(async () => new Response("{}", { status: 200 }));
    await sendBugReportEmail({ ...report, contact: "cuber@example.test" }, send as unknown as typeof fetch);
    const [, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.to).toEqual(["owner@example.test"]);
    expect(body.reply_to).toBe("cuber@example.test");
    expect(body.subject).toBe("[Báo lỗi] [timer] Timer does not stop");
    expect(body.text).toContain("Press space then release it");
  });

  it("fails loudly when Resend refuses the mail", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("RESEND_FROM_EMAIL", "bugs@example.test");
    vi.stubEnv("BUG_REPORT_TO_EMAIL", "owner@example.test");
    const send = vi.fn(async () => new Response("{}", { status: 422 }));
    await expect(sendBugReportEmail(report, send as unknown as typeof fetch)).rejects.toThrow("BUG_REPORT_EMAIL_FAILED_422");
  });
});
