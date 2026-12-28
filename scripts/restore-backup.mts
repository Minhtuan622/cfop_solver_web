/**
 * Mở bản sao lưu thành file SQL:
 *   pnpm backup:restore <file-khóa.pem> <bản-sao-lưu.cfopbak> [phần tiếp theo...]
 * Kết quả ghi vào cfop-restore.sql (đổi bằng biến RESTORE_OUT), rồi nạp vào một database TRỐNG.
 */
import { closeSync, fsyncSync, linkSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { decryptBackup } from "../server/services/backup/format";

const [keyFile, ...parts] = process.argv.slice(2);
if (!keyFile || parts.length === 0) {
  console.error("Cách dùng: pnpm backup:restore <file-khóa.pem> <bản-sao-lưu.cfopbak> [phần tiếp theo...]");
  process.exit(1);
}
const encrypted = Buffer.concat([...parts].sort().map(part => readFileSync(part)));
const sql = gunzipSync(decryptBackup(encrypted, readFileSync(keyFile, "utf8")));
const out = resolve(process.env.RESTORE_OUT || "cfop-restore.sql");
// Chỉ xuất file mới. Tạo bản ghi riêng trong cùng thư mục để không ghi đè file,
// khóa hay liên kết đã tồn tại và không lộ file SQL đang ghi dở ở đường dẫn đích.
const tempDir = mkdtempSync(join(dirname(out), ".cfop-restore-"));
const tempSql = join(tempDir, "restore.sql");
try {
  const fd = openSync(tempSql, "wx", 0o600);
  try {
    writeFileSync(fd, sql);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  // linkSync công bố file đã hoàn chỉnh và sẽ từ chối khi đích đã tồn tại.
  // Không dùng rename thay thế vì có thể ghi đè đích trên POSIX.
  try {
    linkSync(tempSql, out);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") {
      throw new Error("RESTORE_OUT đã tồn tại. Hãy chọn đường dẫn mới; không ghi đè file cũ.");
    }
    throw error;
  }
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
console.log(`Đã ghi ${out} (${sql.length} byte). File này chứa dữ liệu người dùng, xóa khi xong.`);
