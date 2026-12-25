import { createConnection } from "mysql2/promise";

// Dữ liệu giả thêm cho ảnh chụp: đủ lượt để có "Tiến bộ nhất", nhiều nội dung và một bài có cảm xúc.
const db = await createConnection(process.env.DATABASE_URL);
const [people] = await db.query("SELECT id FROM cfop_accounts WHERE email LIKE '%@cfop-demo.test' ORDER BY id");
for (const [index, person] of people.slice(0, 12).entries()) {
  for (let day = 1; day <= 24; day += 1) {
    const key = `2026-11-${String(day).padStart(2, "0")}`;
    await db.query("INSERT IGNORE INTO cfop_daily_results (accountId, dateKey, eventId, elapsedMs, penalty, flags) VALUES (?,?,?,?,?,?)", [person.id, key, "333", 30_000 + index * 700 - day * (index % 4) * 90, "none", ""]);
  }
}
for (const [index, event] of ["222", "333oh", "444", "555", "pyram", "skewb", "clock"].entries()) {
  await db.query("INSERT IGNORE INTO cfop_daily_results (accountId, dateKey, eventId, elapsedMs, penalty, flags) VALUES (?,?,?,?,?,?)", [people[index + 12].id, "2026-12-05", event, 4_000 + index * 9_000, "none", ""]);
}
await db.query("INSERT INTO cfop_feed_posts (accountId, kind, text, likeCount, hahaCount) VALUES (?, 'text', ?, 7, 2)", [people[3].id, "Vừa phá PB ao5 sau một tháng luyện F2L, vui quá mọi người ơi!"]);
await db.end();
