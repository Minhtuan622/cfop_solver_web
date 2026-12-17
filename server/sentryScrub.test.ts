import { describe, expect, it } from "vitest";
import { scrubSentryEvent } from "../shared/sentryScrub";

describe("scrubSentryEvent", () => {
  it("bỏ người dùng, cookie, header, body và query trước khi gửi", () => {
    const event = scrubSentryEvent({
      user: { email: "a@b.co", ip_address: "1.2.3.4" },
      server_name: "box-1",
      extra: { token: "x" },
      request: {
        url: "https://cfopsolver.up.railway.app/profile/123?code=secret",
        cookies: { session: "s" },
        headers: { authorization: "Bearer x" },
        data: { password: "p" },
        query_string: "code=secret",
      },
      message: "Failed for me@example.com at https://x.y/z?token=1 id 12345678",
      exception: { values: [{ value: "Lỗi với tester@example.com" }] },
      breadcrumbs: [
        { category: "console", message: "password=1" },
        { category: "navigation", data: { from: "/data-deletion?code=abc", to: "/profile/9?x=1" } },
      ],
    });
    expect(event.user).toBeUndefined();
    expect(event.server_name).toBeUndefined();
    expect(event.extra).toBeUndefined();
    expect(event.request).toEqual({ url: "/profile" });
    expect(event.message).not.toMatch(/example\.com|token=|12345678/);
    expect(event.exception?.values?.[0].value).toContain("<email>");
    expect(event.breadcrumbs).toEqual([
      { category: "navigation", data: { from: "/data-deletion", to: "/profile" } },
    ]);
  });
});
