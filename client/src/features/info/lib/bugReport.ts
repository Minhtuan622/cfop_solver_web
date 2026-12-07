import { ISSUES_URL } from "./links";

export const BUG_CATEGORIES = ["solver", "timer", "video", "learn", "rooms", "account", "ui", "other"] as const;
export type BugCategory = (typeof BUG_CATEGORIES)[number];

export type BugEnvironment = {
  page: string;
  language: string;
  theme: string;
  viewport: string;
  userAgent: string;
};

export type BugReportInput = {
  category: BugCategory;
  title: string;
  steps: string;
  expected: string;
  environment: BugEnvironment | null;
};

export const TITLE_MAX = 100;
export const TEXT_MAX = 1500;

// GitHub cắt URL quá dài, nên mỗi ô được giới hạn để cả đường dẫn luôn nằm dưới ~7 KB.
const clip = (value: string, max: number) => value.trim().slice(0, max);

export function readBugEnvironment(language: string): BugEnvironment {
  return {
    page: window.location.pathname,
    language,
    theme: document.documentElement.dataset.theme ?? "light",
    viewport: `${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio || 1}x`,
    userAgent: navigator.userAgent.slice(0, 200),
  };
}

export function isReportReady(input: Pick<BugReportInput, "title" | "steps">): boolean {
  return input.title.trim().length >= 5 && input.steps.trim().length >= 10;
}

export function buildBugReportBody(input: BugReportInput): string {
  const lines = [
    `**Khu vực / Area:** ${input.category}`,
    "",
    "### Các bước tái hiện / Steps to reproduce",
    clip(input.steps, TEXT_MAX),
  ];
  const expected = clip(input.expected, TEXT_MAX);
  if (expected) lines.push("", "### Kết quả mong đợi / Expected", expected);
  if (input.environment) {
    const env = input.environment;
    lines.push(
      "",
      "### Môi trường / Environment",
      `- Page: ${env.page}`,
      `- Language: ${env.language}`,
      `- Theme: ${env.theme}`,
      `- Viewport: ${env.viewport}`,
      `- User agent: ${env.userAgent}`,
    );
  }
  return lines.join("\n");
}

export function buildBugReportTitle(input: Pick<BugReportInput, "category" | "title">): string {
  return `[${input.category}] ${clip(input.title, TITLE_MAX)}`;
}

export function buildIssueUrl(input: BugReportInput): string {
  const params = new URLSearchParams({
    title: buildBugReportTitle(input),
    body: buildBugReportBody(input),
    labels: "bug",
  });
  return `${ISSUES_URL}/new?${params.toString()}`;
}
