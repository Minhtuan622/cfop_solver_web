import { ISSUES_URL } from "./links";
import { buildBugReportBody, buildBugReportTitle, type BugEnvironment, type BugReportInput } from "../../../../../shared/bugReport";

export * from "../../../../../shared/bugReport";

export function readBugEnvironment(language: string): BugEnvironment {
  return {
    page: window.location.pathname,
    language,
    theme: document.documentElement.dataset.theme ?? "light",
    viewport: `${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio || 1}x`,
    userAgent: navigator.userAgent.slice(0, 200),
  };
}

export function buildIssueUrl(input: BugReportInput): string {
  const params = new URLSearchParams({
    title: buildBugReportTitle(input),
    body: buildBugReportBody(input),
    labels: "bug",
  });
  return `${ISSUES_URL}/new?${params.toString()}`;
}
