import { createConnection } from "mysql2/promise";

// Dữ liệu giả thêm cho ảnh chụp: tháng 11 (để có "Tiến bộ nhất"), bài có cảm xúc, 333oh và phiếu bầu.
const db = await createConnection(process.env.DATABASE_URL);
const [people] = await db.query("SELECT id, displayName FROM cfop_accounts WHERE email LIKE '%@cfop-demo.test' ORDER BY id");
const month = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 7);
for (const [index, person] of people.slice(0, 12).entries()) {
  for (let day = 10; day < 17; day += 1) {
    await db.query("INSERT IGNORE INTO cfop_daily_results (accountId, dateKey, eventId, elapsedMs, penalty, flags) VALUES (?,?,?,?,?,?)", [person.id, `2026-11-${day}`, "333", 30_000 + index * 900, "none", ""]);
  }
  await db.query("INSERT IGNORE INTO cfop_daily_results (accountId, dateKey, eventId, elapsedMs, penalty, flags) VALUES (?,?,?,?,?,?)", [person.id, `${month}-05`, "333oh", 21_000 + index * 1_300, "none", ""]);
}
await db.query("INSERT INTO cfop_feed_posts (accountId, kind, text, likeCount, hahaCount) VALUES (?, 'text', ?, 7, 2)", [people[3].id, "Vừa phá PB ao5 sau một tháng luyện F2L, vui quá mọi người ơi!"]);
for (const [voter, category, nominee] of [[4, "inspire", 1], [5, "inspire", 1], [6, "inspire", 2], [7, "helper", 3], [8, "helper", 3], [9, "newcomer", 8], [10, "helper", 5]]) {
  await db.query("INSERT INTO cfop_award_votes (month, category, voterId, nomineeId) VALUES (?,?,?,?)", [month, category, people[voter].id, people[nominee].id]);
}
await db.end();
