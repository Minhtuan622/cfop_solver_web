import { drizzle } from "drizzle-orm/mysql2";
import { sql } from "drizzle-orm";
import { createPool } from "mysql2";
import { mysqlOptions } from "../../scripts/mysqlOptions.mjs";

/**
 * Số kết nối tối đa tới MySQL của một tiến trình. Mặc định 10 như trước (mysql2 mặc định),
 * chỉnh bằng DB_POOL_SIZE khi tăng số bản chạy hoặc max_connections của MySQL.
 */
export function databasePoolSize(value = process.env.DB_POOL_SIZE) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 100) : 10;
}

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      const pool = createPool({
        ...mysqlOptions(process.env.DATABASE_URL),
        connectionLimit: databasePoolSize(),
        waitForConnections: true,
        enableKeepAlive: true,
      });
      _db = drizzle({ client: pool });
    } catch (error) { console.warn("[Database] Failed to connect:", error); _db = null; }
  }
  return _db;
}

export async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  return db;
}

export async function databaseReady(): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  try {
    await db.execute(sql`select 1`);
    return true;
  } catch (error) {
    console.warn("[Database] Not ready:", error);
    return false;
  }
}
