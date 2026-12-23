/**
 * Mở bản sao lưu thành file SQL:
 *   pnpm backup:restore <file-khóa.pem> <bản-sao-lưu.cfopbak> [phần tiếp theo...]
 * Kết quả ghi vào cfop-restore.sql (đổi bằng biến RESTORE_OUT), rồi nạp vào một database TRỐNG.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { decryptBackup } from "../server/services/backup/format";

const [keyFile, ...parts] = process.argv.slice(2);
if (!keyFile || parts.length === 0) {
  console.error("Cách dùng: pnpm backup:restore <file-khóa.pem> <bản-sao-lưu.cfopbak> [phần tiếp theo...]");
  process.exit(1);
}
const encrypted = Buffer.concat([...parts].sort().map(part => readFileSync(part)));
const sql = gunzipSync(decryptBackup(encrypted, readFileSync(keyFile, "utf8")));
const out = process.env.RESTORE_OUT || "cfop-restore.sql";
writeFileSync(out, sql, { mode: 0o600 });
console.log(`Đã ghi ${out} (${sql.length} byte). File này chứa dữ liệu người dùng, xóa khi xong.`);
