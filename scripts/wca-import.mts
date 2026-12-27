/**
 * Nhập bản export kết quả WCA rồi gửi lên web. Chạy trong GitHub Actions (.github/workflows/wca-export.yml):
 * phần nặng (tải ~400 MB, đọc hàng triệu dòng) nằm ở máy của GitHub, web chỉ nhận dữ liệu đã nén.
 */
import { exportKeys, type ExportMeta } from "../shared/wcaExport";
import { packText } from "../server/db/packed";
import { runWcaExportSync, type ExportInfo } from "../server/services/wcaExport/job";

const EXPORT_INFO_URL = "https://www.worldcubeassociation.org/api/v0/export/public";
const SITE_URL = (process.env.SITE_URL || "https://cfopsolver.up.railway.app").replace(/\/$/, "");
const BATCH_BYTES = 1_500_000;
const BATCH_ROWS = 200;

/** Token của GitHub chỉ sống vài phút nên xin lại cho mỗi request. */
async function workflowToken() {
  const url = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const secret = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!url || !secret) throw new Error("Run this in GitHub Actions with permission id-token: write");
  const response = await fetch(`${url}&audience=cfop-wca-import`, { headers: { authorization: `Bearer ${secret}` } });
  if (!response.ok) throw new Error(`OIDC token failed: HTTP ${response.status}`);
  return ((await response.json()) as { value: string }).value;
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(`${SITE_URL}/api/internal/wca-import${path}`, {
      method: body ? "POST" : "GET",
      headers: { authorization: `Bearer ${await workflowToken()}`, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(120_000),
    }).catch((error: unknown) => error as Error);
    if (response instanceof Response && response.ok) return (await response.json()) as T;
    const reason = response instanceof Response ? `HTTP ${response.status}` : response.message;
    if (attempt >= 4) throw new Error(`WCA import request failed: ${reason}`);
    await new Promise(resolve => setTimeout(resolve, attempt * 10_000));
  }
}

async function save(snapshots: ReadonlyMap<string, unknown>, exportDate: string) {
  let rows: { key: string; payload: string }[] = [];
  let bytes = 0;
  const flush = async () => {
    if (rows.length) await call("", { exportDate, rows });
    rows = [];
    bytes = 0;
  };
  for (const [key, value] of snapshots) {
    if (key === exportKeys.meta) continue;
    const payload = `gz:${await packText(JSON.stringify(value))}`;
    if (bytes + payload.length > BATCH_BYTES || rows.length >= BATCH_ROWS) await flush();
    rows.push({ key, payload });
    bytes += payload.length;
  }
  await flush();
  await call("/finish", { meta: snapshots.get(exportKeys.meta) });
}

const result = await runWcaExportSync({
  fetchInfo: async () => {
    const response = await fetch(EXPORT_INFO_URL, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`WCA export info failed: HTTP ${response.status}`);
    return (await response.json()) as ExportInfo;
  },
  download: async function* (url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(30 * 60 * 1000) });
    if (!response.ok || !response.body) throw new Error(`WCA export download failed: HTTP ${response.status}`);
    yield* response.body as unknown as AsyncIterable<Uint8Array>;
  },
  readMeta: async () => (await call<{ meta: ExportMeta | null }>("")).meta,
  save,
  now: Date.now,
});
console.log(`WCA export: ${result}`);
