import { claimBackupRun, readBackupState, recordBackupResult } from "../../db/backup";
import { communityAdminEmails } from "../communityAdmin";
import { gzipDump } from "./dump";
import { encryptBackup } from "./format";
import { sendBackupEmail } from "./mail";

const HOUR = 60 * 60 * 1000;
const FIRST_CHECK_MS = 60 * 1000;
/** Chừa một giờ để lịch không trôi dần sang sau. */
const DAILY_MS = 23 * HOUR;
const RETRY_MS = 50 * 60 * 1000;
export const MANUAL_GAP_MS = 60 * 1000;

export type BackupDeps = {
  env: NodeJS.ProcessEnv;
  now: () => number;
  readState: typeof readBackupState;
  claim: typeof claimBackupRun;
  record: typeof recordBackupResult;
  dump: (url: string) => Promise<Buffer>;
  send: typeof sendBackupEmail;
};

const defaultDeps = (): BackupDeps => ({
  env: process.env,
  now: Date.now,
  readState: readBackupState,
  claim: claimBackupRun,
  record: recordBackupResult,
  dump: gzipDump,
  send: sendBackupEmail,
});

/** Bản sao lưu gửi qua Resend tới các email quản trị (CFOP_ADMIN_EMAILS). */
export function backupMailConfig(env: NodeJS.ProcessEnv = process.env) {
  const apiKey = env.RESEND_API_KEY?.trim() ?? "";
  const from = env.RESEND_FROM_EMAIL?.trim() ?? "";
  const to = [...communityAdminEmails(env.CFOP_ADMIN_EMAILS ?? "")];
  return apiKey && from && to.length && env.DATABASE_URL ? { apiKey, from, to, url: env.DATABASE_URL } : null;
}

/** Khóa tạo ở trang Quản trị được ưu tiên hơn biến BACKUP_PUBLIC_KEY. */
export function activeBackupKey(state: { publicKey: string | null } | null, env: NodeJS.ProcessEnv = process.env) {
  return state?.publicKey || env.BACKUP_PUBLIC_KEY?.trim() || null;
}

/** Chụp, nén, mã hóa và gửi một bản. "busy" khi vừa có lần chạy khác trong khoảng minGap. */
export async function runBackup(minGap: number, deps: BackupDeps = defaultDeps()): Promise<"sent" | "off" | "busy"> {
  const config = backupMailConfig(deps.env);
  const key = activeBackupKey(await deps.readState(), deps.env);
  if (!config || !key) return "off";
  const startedAt = deps.now();
  if (!(await deps.claim(startedAt, minGap))) return "busy";
  try {
    const data = encryptBackup(await deps.dump(config.url), key);
    await deps.send({ apiKey: config.apiKey, from: config.from, to: config.to, data, takenAt: new Date(startedAt) });
    await deps.record({ lastSuccessAt: deps.now(), lastSizeBytes: data.length, lastError: null });
    console.log(`[Backup] Sent ${data.length} bytes.`);
    return "sent";
  } catch (error) {
    // Chỉ giữ mã lỗi của Resend hoặc MySQL, không giữ câu lệnh có thể chứa dữ liệu người dùng.
    const code = (error as { code?: string }).code;
    const reason = code ?? (error instanceof Error ? error.message : "UNKNOWN");
    await deps.record({ lastError: reason.slice(0, 180) });
    console.error(`[Backup] Failed: ${reason}`);
    throw error;
  }
}

export async function runDueBackup(deps: BackupDeps = defaultDeps()) {
  const state = await deps.readState();
  if (state?.lastSuccessAt && deps.now() - state.lastSuccessAt < DAILY_MS) return "fresh" as const;
  return runBackup(RETRY_MS, deps);
}

/**
 * Kiểm tra lúc máy chủ khởi động rồi mỗi giờ. Gói Free cho web ngủ khi vắng khách, nên lần thức dậy
 * đầu tiên sau 24 giờ sẽ gửi bản mới.
 */
export function startBackupScheduler(): boolean {
  if (!backupMailConfig()) return false;
  const tick = () => void runDueBackup().catch(() => undefined);
  setTimeout(tick, FIRST_CHECK_MS).unref();
  setInterval(tick, HOUR).unref();
  return true;
}
