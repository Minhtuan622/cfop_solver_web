import type { Express, Response } from "express";
import { databaseReady } from "../db/core";

const DB_CHECK_TIMEOUT_MS = 3_000;
const startedAt = Date.now();

type Probe = () => Promise<boolean>;

/** Hỏi cơ sở dữ liệu một câu `select 1`, quá 3 giây coi như không sẵn sàng (để bộ kiểm tra không treo). */
export async function checkDatabase(probe: Probe = databaseReady, timeoutMs = DB_CHECK_TIMEOUT_MS) {
  const begin = Date.now();
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<boolean>(resolve => {
    timer = setTimeout(() => resolve(false), timeoutMs);
  });
  const ok = await Promise.race([probe().catch(() => false), timeout]);
  clearTimeout(timer);
  return { ok, latencyMs: Date.now() - begin };
}

function noStore(res: Response) {
  res.setHeader("Cache-Control", "no-store");
}

/**
 * Ba đường kiểm tra sức khỏe:
 * `/_app/health` chỉ cho biết tiến trình còn sống (Docker HEALTHCHECK dùng),
 * `/_app/ready` thêm kiểm tra cơ sở dữ liệu (Railway dùng trước khi chuyển lưu lượng sang bản mới),
 * `/healthz` là bản đầy đủ để theo dõi từ bên ngoài: máy chủ, cơ sở dữ liệu, độ trễ, thời gian chạy và phiên bản.
 */
export function registerHealthRoutes(app: Express, probe: Probe = databaseReady) {
  app.get("/_app/health", (_req, res) => {
    noStore(res);
    res.status(200).json({ ok: true });
  });
  app.get("/_app/ready", async (_req, res) => {
    noStore(res);
    const database = await checkDatabase(probe);
    res.status(database.ok ? 200 : 503).json({ ok: database.ok, database: database.ok });
  });
  app.get("/healthz", async (_req, res) => {
    noStore(res);
    const database = await checkDatabase(probe);
    res.status(database.ok ? 200 : 503).json({
      ok: database.ok,
      server: { ok: true, uptimeSec: Math.round((Date.now() - startedAt) / 1000) },
      database,
      version: process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7) || "dev",
      checkedAt: new Date().toISOString(),
    });
  });
}
