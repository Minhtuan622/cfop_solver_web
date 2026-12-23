/** Mỗi email một phần, để sau khi mã hóa base64 vẫn nằm trong giới hạn đính kèm của Resend và Gmail. */
export const BACKUP_PART_BYTES = 14 * 1024 * 1024;

export type BackupMail = { apiKey: string; from: string; to: string[]; data: Buffer; takenAt: Date };

export function backupParts(data: Buffer, takenAt: Date, partBytes = BACKUP_PART_BYTES) {
  const stamp = takenAt.toISOString().slice(0, 16).replace(/[:T]/g, "-");
  const count = Math.max(1, Math.ceil(data.length / partBytes));
  return Array.from({ length: count }, (_, index) => ({
    filename: `cfop-backup-${stamp}.cfopbak${count > 1 ? `.${String(index + 1).padStart(3, "0")}` : ""}`,
    content: data.subarray(index * partBytes, (index + 1) * partBytes),
  }));
}

export async function sendBackupEmail({ apiKey, from, to, data, takenAt }: BackupMail, send: typeof fetch = fetch) {
  const parts = backupParts(data, takenAt);
  for (const [index, part] of parts.entries()) {
    const counter = parts.length > 1 ? ` (${index + 1}/${parts.length})` : "";
    const response = await send("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to,
        subject: `[Sao lưu CFOP] ${takenAt.toISOString().slice(0, 10)}${counter}`,
        text: "File đính kèm là bản sao lưu cơ sở dữ liệu đã mã hóa, chỉ mở được bằng file khóa riêng của bạn. Cách khôi phục nằm trong docs/operations/van-hanh.md.",
        attachments: [{ filename: part.filename, content: part.content.toString("base64") }],
      }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`RESEND_${response.status} ${detail}`.slice(0, 180));
    }
  }
}
