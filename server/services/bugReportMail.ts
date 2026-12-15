import { buildBugReportBody, buildBugReportTitle, type BugReportInput } from "../../shared/bugReport";

type BugMailEnv = "RESEND_API_KEY" | "RESEND_FROM_EMAIL" | "BUG_REPORT_TO_EMAIL";

function configuredValue(name: BugMailEnv) {
  return process.env[name]?.trim() ?? "";
}

/** Reports go by email only when Resend and the maintainer's address are both set on the server. */
export function bugReportEmailConfigured() {
  return Boolean(configuredValue("RESEND_API_KEY") && configuredValue("RESEND_FROM_EMAIL") && configuredValue("BUG_REPORT_TO_EMAIL"));
}

/** Sends one bug report to BUG_REPORT_TO_EMAIL. `contact` (optional) becomes the reply address. */
export async function sendBugReportEmail(input: BugReportInput & { contact?: string }, send: typeof fetch = fetch) {
  const apiKey = configuredValue("RESEND_API_KEY");
  const from = configuredValue("RESEND_FROM_EMAIL");
  const to = configuredValue("BUG_REPORT_TO_EMAIL");
  if (!apiKey || !from || !to) throw new Error("BUG_REPORT_EMAIL_NOT_CONFIGURED");
  const contact = input.contact?.trim();
  const text = [buildBugReportBody(input), "", `Liên hệ / Contact: ${contact || "(không để lại)"}`].join("\n");
  const response = await send("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: to.split(",").map(item => item.trim()).filter(Boolean),
      subject: `[Báo lỗi] ${buildBugReportTitle(input)}`,
      text,
      ...(contact ? { reply_to: contact } : {}),
    }),
  });
  if (!response.ok) throw new Error(`BUG_REPORT_EMAIL_FAILED_${response.status}`);
}
