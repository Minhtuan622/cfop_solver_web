import { describe, expect, it } from "vitest";
import { TEXT_MAX, buildBugReportBody, buildIssueUrl, isReportReady, readReportContext, reportContextHref, type BugReportInput } from "./bugReport";

const base: BugReportInput = {
  category: "timer",
  title: "Timer không dừng",
  steps: "Bấm giữ phím cách rồi thả ra, đồng hồ vẫn chạy.",
  expected: "",
  environment: null,
};

describe("bugReport", () => {
  it("carries only fixed report contexts and ignores unknown categories or other parameters", () => {
    expect(reportContextHref("solver")).toBe("/report-bug?category=solver");
    expect(reportContextHref("timer")).toBe("/report-bug?category=timer");
    expect(readReportContext("?category=solver&url=private&error=private")).toBe("solver");
    expect(readReportContext("?category=timer")).toBe("timer");
    expect(readReportContext("?category=private")).toBeNull();
    expect(readReportContext("?category=video")).toBeNull();
    expect(readReportContext("")).toBeNull();
  });

  it("chỉ cho gửi khi có tiêu đề và mô tả đủ dài", () => {
    expect(isReportReady({ title: "abc", steps: "x" })).toBe(false);
    expect(isReportReady(base)).toBe(true);
  });

  it("URL trỏ tới issue mới, gắn nhãn bug và tiêu đề có khu vực", () => {
    const url = new URL(buildIssueUrl(base));
    expect(url.pathname.endsWith("/issues/new")).toBe(true);
    expect(url.searchParams.get("labels")).toBe("bug");
    expect(url.searchParams.get("title")).toBe("[timer] Timer không dừng");
    expect(url.searchParams.get("body")).toContain(base.steps);
  });

  it("chỉ kèm môi trường khi người dùng cho phép, và cắt ô quá dài", () => {
    expect(buildBugReportBody(base)).not.toContain("Environment");
    const withEnv = buildBugReportBody({
      ...base,
      steps: "x".repeat(TEXT_MAX * 2),
      environment: { page: "/timer", language: "vi", theme: "light", viewport: "390x844 @3x", userAgent: "UA" },
    });
    expect(withEnv).toContain("- Page: /timer");
    expect(withEnv.length).toBeLessThan(TEXT_MAX + 600);
  });
});
