import { createConnection, escape, escapeId, type RowDataPacket, type TypeCast } from "mysql2";
import { Readable, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGzip } from "node:zlib";

/**
 * Bảng chỉ lưu cấu trúc, không lưu dữ liệu: bản sao số liệu công khai của WCA, khoảng 100 MB,
 * máy chủ nhập lại được từ WCA.
 */
export const SCHEMA_ONLY_TABLES = new Set(["cfop_wca_export"]);
const STATEMENT_CHARS = 1_000_000;
const BINARY_TYPES = new Set(["binary", "varbinary", "tinyblob", "blob", "mediumblob", "longblob", "bit", "geometry"]);

/** SQL dựng lại toàn bộ cơ sở dữ liệu vào một database trống, đọc từ một ảnh chụp nhất quán. */
export async function* dumpDatabase(url: string): AsyncGenerator<string> {
  const connection = createConnection({ uri: url, allowPublicKeyRetrieval: true });
  const db = connection.promise();
  try {
    await db.query("SET time_zone = '+00:00'");
    await db.query("SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ");
    await db.query("START TRANSACTION WITH CONSISTENT SNAPSHOT");
    const [tables] = await db.query<RowDataPacket[]>("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'");
    yield "SET NAMES utf8mb4;\nSET time_zone = '+00:00';\nSET FOREIGN_KEY_CHECKS = 0;\nSET UNIQUE_CHECKS = 0;\nSET SESSION sql_mode = 'NO_AUTO_VALUE_ON_ZERO';\n";
    for (const table of tables) {
      const name = String(Object.values(table)[0]);
      const [created] = await db.query<RowDataPacket[]>(`SHOW CREATE TABLE ${escapeId(name)}`);
      yield `\n${String(created[0]["Create Table"])};\n`;
      if (SCHEMA_ONLY_TABLES.has(name)) continue;
      const [columns] = await db.query<RowDataPacket[]>(
        "SELECT COLUMN_NAME AS name, DATA_TYPE AS type, GENERATION_EXPRESSION AS expression FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION",
        [name]
      );
      // Cột tự tính (generated) không ghi giá trị được, MySQL tự tính lại khi nạp.
      const stored = columns.filter(column => !column.expression).map(column => escapeId(String(column.name))).join(", ");
      const binary = new Set(columns.filter(column => BINARY_TYPES.has(String(column.type))).map(column => String(column.name)));
      // Giữ nguyên chữ MySQL trả về (ngày giờ, JSON, số lớn) để không đổi giá trị khi ghi lại.
      const typeCast: TypeCast = field => (binary.has(field.name) ? field.buffer() : field.string("utf8"));
      const rows = connection.query({ sql: `SELECT ${stored} FROM ${escapeId(name)}`, typeCast }).stream();
      let values: string[] = [];
      let size = 0;
      let insert = "";
      for await (const row of rows as AsyncIterable<RowDataPacket>) {
        insert ||= `INSERT INTO ${escapeId(name)} (${stored}) VALUES\n`;
        const value = `(${Object.values(row).map(cell => escape(cell)).join(", ")})`;
        values.push(value);
        size += value.length;
        if (size >= STATEMENT_CHARS) {
          yield `${insert}${values.join(",\n")};\n`;
          values = [];
          size = 0;
        }
      }
      if (values.length) yield `${insert}${values.join(",\n")};\n`;
    }
    yield "\nSET FOREIGN_KEY_CHECKS = 1;\nSET UNIQUE_CHECKS = 1;\n-- end of backup\n";
  } finally {
    connection.destroy();
  }
}

export async function gzipDump(url: string): Promise<Buffer> {
  const chunks: Buffer[] = [];
  const sink = new Writable({
    write(chunk: Buffer, _encoding, done) {
      chunks.push(chunk);
      done();
    },
  });
  await pipeline(Readable.from(dumpDatabase(url)), createGzip(), sink);
  return Buffer.concat(chunks);
}
