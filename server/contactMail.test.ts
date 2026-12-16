import { afterEach, describe, expect, it, vi } from "vitest";
import { sendContactEmail } from "./services/contactMail";
import { isContactReady } from "../shared/contactMessage";

const message = { topic: "privacy" as const, name: "Lan", email: "cuber@example.test", message: "Mình muốn xóa dữ liệu đồng bộ." };

describe("contact email", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("needs a valid email and a message of at least 10 characters", () => {
    expect(isContactReady({ email: "cuber@example.test", message: "Xin chào bạn nhé" })).toBe(true);
    expect(isContactReady({ email: "not-an-email", message: "Xin chào bạn nhé" })).toBe(false);
    expect(isContactReady({ email: "cuber@example.test", message: "ngắn" })).toBe(false);
  });

  it("goes to the maintainer with the sender as reply-to", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("RESEND_FROM_EMAIL", "CFOP <bugs@example.test>");
    vi.stubEnv("BUG_REPORT_TO_EMAIL", "owner@example.test");
    const send = vi.fn(async () => new Response("{}", { status: 200 }));
    await sendContactEmail(message, send as unknown as typeof fetch);
    const [, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.to).toEqual(["owner@example.test"]);
    expect(body.reply_to).toBe("cuber@example.test");
    expect(body.subject).toBe("[Liên hệ] [privacy] Lan");
    expect(body.text).toContain("Mình muốn xóa dữ liệu đồng bộ.");
  });

  it("fails loudly when Resend refuses the mail", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("RESEND_FROM_EMAIL", "bugs@example.test");
    vi.stubEnv("BUG_REPORT_TO_EMAIL", "owner@example.test");
    const send = vi.fn(async () => new Response("{}", { status: 422 }));
    await expect(sendContactEmail(message, send as unknown as typeof fetch)).rejects.toThrow("CONTACT_EMAIL_FAILED_422");
  });
});
