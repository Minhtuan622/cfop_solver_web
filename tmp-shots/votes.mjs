import { createConnection } from "mysql2/promise";

const db = await createConnection(process.env.DATABASE_URL);
const [people] = await db.query("SELECT id FROM cfop_accounts WHERE email LIKE '%@cfop-demo.test' ORDER BY id");
const [nominees] = await db.query("SELECT id, category FROM cfop_award_nominees ORDER BY id");
let voter = 2;
for (const category of ["cuber", "vncuber", "cube3x3"]) {
  const nominee = nominees.find(row => row.category === category);
  for (let index = 0; index < 3; index += 1) {
    await db.query("INSERT IGNORE INTO cfop_award_votes (year, category, voterId, nomineeId) VALUES (2026,?,?,?)", [category, people[voter++].id, nominee.id]);
  }
}
await db.end();
