import { ISSUES_URL } from "./links";
import { buildBugReportBody, buildBugReportTitle, type BugEnvironment, type BugReportInput } from "../../../../../shared/bugReport";

export * from "../../../../../shared/bugReport";

// Only fixed product areas are carried by contextual links, never a live URL,
// error string, scramble, solve ID, or other user data.
const reportContextPages = { solver: "/learn/solve", timer: "/timer" } as const;
export type ReportContext = keyof typeof reportContextPages;

export function readReportContext(search: string): ReportContext | null {
  const category = new URLSearchParams(search).get("category");
  return category === "solver" || category === "timer" ? category : null;
}

export function reportContextHref(context: ReportContext): string {
  return `/report-bug?category=${context}`;
}

export function readBugEnvironment(language: string, context: ReportContext | null = null): BugEnvironment {
  return {
    page: context ? reportContextPages[context] : window.location.pathname,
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
