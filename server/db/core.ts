import { drizzle } from "drizzle-orm/mysql2";
import { sql } from "drizzle-orm";
import { createPool } from "mysql2";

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
        uri: process.env.DATABASE_URL,
        connectionLimit: databasePoolSize(),
        // Kết nối rảnh được đóng sau 1 phút để MySQL không giữ bộ nhớ cho chúng.
        maxIdle: Math.min(databasePoolSize(), 3),
        idleTimeout: 60_000,
        waitForConnections: true,
        enableKeepAlive: true,
        // MySQL 8 dùng caching_sha2_password: sau mỗi lần MySQL khởi động lại (hoặc ngủ rồi
        // thức trên gói Free), lần đăng nhập đầu cần lấy khóa RSA của server. Kết nối đi qua
        // mạng nội bộ Railway nên cho phép lấy khóa, nếu không web sẽ mất kết nối DB.
        allowPublicKeyRetrieval: true,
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
