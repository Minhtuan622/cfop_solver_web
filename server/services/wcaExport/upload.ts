import { json, type Express, type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { exportKeys, type ExportMeta } from "../../../shared/wcaExport";
import { compactWcaExportTable, PACKED_PREFIX, readWcaExportSnapshot, upsertWcaExportRows } from "../../db/wcaExport";
import { packText } from "../../db/packed";
import { verifyWorkflowToken } from "./githubOidc";

export const WCA_IMPORT_PATH = "/api/internal/wca-import";

const exportDate = z.string().min(1).max(40);
const rowsInput = z.object({
  exportDate,
  rows: z.array(z.object({ key: z.string().min(1).max(80), payload: z.string().startsWith(PACKED_PREFIX) })).min(1).max(500),
});
const finishInput = z.object({ meta: z.looseObject({ exportDate, ingestedAt: z.number(), packed: z.literal(true) }) });

/** Nhận dữ liệu do workflow wca-export.yml gửi lên, theo từng lô nhỏ để web không tốn bộ nhớ. */
export function registerWcaImportRoutes(app: Express, verifyToken = verifyWorkflowToken) {
  const authorize: RequestHandler = async (req, res, next) => {
    // CDN của Railway không được giữ câu trả lời của route này.
    res.set("Cache-Control", "no-store");
    const token = req.headers.authorization?.replace(/^Bearer /, "") ?? "";
    if (token && (await verifyToken(token))) return next();
    res.status(401).json({ message: "Không tìm thấy." });
  };
  const body = json({ limit: "4mb" });
  // Một lần nhập gửi chừng một trăm lô, nên hạn mức này rộng cho workflow mà vẫn chặn gọi phá.
  const limiter = rateLimit({ windowMs: 10 * 60_000, limit: 600, standardHeaders: true, legacyHeaders: false, message: { message: "Không tìm thấy." } });

  app.get(WCA_IMPORT_PATH, limiter, authorize, async (_req, res) => {
    res.json({ meta: await readWcaExportSnapshot<ExportMeta>(exportKeys.meta) });
  });

  app.post(WCA_IMPORT_PATH, limiter, authorize, body, async (req, res) => {
    const input = rowsInput.safeParse(req.body);
    if (!input.success) return void res.status(400).json({ message: "Dữ liệu gửi lên quá lớn." });
    await upsertWcaExportRows(input.data.rows, input.data.exportDate, Date.now());
    res.json({ saved: input.data.rows.length });
  });

  // Dòng meta ghi sau cùng: chỉ khi mọi lô đã vào thì lần nhập mới được tính là xong.
  app.post(`${WCA_IMPORT_PATH}/finish`, limiter, authorize, body, async (req, res) => {
    const input = finishInput.safeParse(req.body);
    if (!input.success) return void res.status(400).json({ message: "Dữ liệu gửi lên quá lớn." });
    const previous = await readWcaExportSnapshot<ExportMeta>(exportKeys.meta);
    const { meta } = input.data;
    const payload = PACKED_PREFIX + (await packText(JSON.stringify(meta)));
    await upsertWcaExportRows([{ key: exportKeys.meta, payload }], meta.exportDate, Date.now());
    console.log("[WcaExport] Imported a new results export.");
    if (!previous?.packed) await compactWcaExportTable().catch(error => console.warn("[WcaExport] Compact failed:", error));
    res.json({ ok: true });
  });
}
