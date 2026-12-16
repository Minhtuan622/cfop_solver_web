import { buildContactSubject, buildContactText, type ContactInput } from "../../shared/contactMessage";
import { bugReportEmailConfigured } from "./bugReportMail";

/** Liên hệ dùng chung cấu hình email với báo lỗi: gửi tới BUG_REPORT_TO_EMAIL, trả lời thẳng về email người gửi. */
export const contactEmailConfigured = bugReportEmailConfigured;

export async function sendContactEmail(input: ContactInput, send: typeof fetch = fetch) {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const from = process.env.RESEND_FROM_EMAIL?.trim() ?? "";
  const to = process.env.BUG_REPORT_TO_EMAIL?.trim() ?? "";
  if (!apiKey || !from || !to) throw new Error("CONTACT_EMAIL_NOT_CONFIGURED");
  const response = await send("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: to.split(",").map(item => item.trim()).filter(Boolean),
      subject: buildContactSubject(input),
      text: buildContactText(input),
      reply_to: input.email.trim(),
    }),
  });
  if (!response.ok) throw new Error(`CONTACT_EMAIL_FAILED_${response.status}`);
}
