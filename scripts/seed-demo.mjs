// Dữ liệu demo cho môi trường LOCAL: tài khoản giả, lịch sử solve, Daily, phòng thi.
//
//   node scripts/seed-demo.mjs seed  [--accounts 100] [--days 21]
//   node scripts/seed-demo.mjs clean
//
// Mọi tài khoản có email dạng demo+NNN@cfop-demo.test, nên `clean` chỉ xoá đúng chúng
// (khoá ngoại ON DELETE CASCADE dọn phiên, trạng thái cloud, phòng, kết quả, Daily).
// Chạy lại `seed` không nhân đôi: nó dọn dữ liệu demo cũ trước. Từ chối chạy nếu DATABASE_URL
// không trỏ tới máy local, để không đổ dữ liệu giả vào production.
import { randomBytes, scryptSync } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createConnection } from "mysql2/promise";
import { mysqlOptions } from "./mysqlOptions.mjs";

export const DEMO_DOMAIN = "cfop-demo.test";
export const DEMO_PASSWORD = "DemoPass123!";

function loadEnv() {
  for (const name of [".env", ".env.local"]) {
    const file = resolve(import.meta.dirname, "..", name);
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
      if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
    }
  }
}

export function assertLocalDatabase(url) {
  const host = new URL(url).hostname;
  if (!["127.0.0.1", "localhost", "::1", "database"].includes(host)) {
    throw new Error(`Từ chối seed dữ liệu demo vào máy chủ không phải local (${host}).`);
  }
}

// RNG có seed để dữ liệu lặp lại được giữa các lần chạy.
export function makeRng(seed = 20261204) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = ["Minh", "Anh", "Bảo", "Chi", "Dũng", "Giang", "Hà", "Hải", "Hưng", "Khánh", "Lan", "Linh", "Long", "Mai", "Nam", "Ngân", "Phúc", "Quân", "Sơn", "Thảo", "Trang", "Tuấn", "Việt", "Yến"];
const LAST = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Vũ", "Đặng", "Bùi", "Đỗ", "Ngô"];
const EVENTS = [
  ["333", 0.62],
  ["222", 0.12],
  ["444", 0.08],
  ["pyram", 0.06],
  ["skewb", 0.06],
  ["333oh", 0.06],
];
const MOVES = ["U", "D", "R", "L", "F", "B"];
const MODS = ["", "'", "2"];

export function randomScramble(rng, length = 20) {
  const out = [];
  let last = -1;
  while (out.length < length) {
    const face = Math.floor(rng() * 6);
    if (face === last || (last >= 0 && Math.floor(face / 2) === Math.floor(last / 2) && out.length && face < last)) continue;
    out.push(MOVES[face] + MODS[Math.floor(rng() * 3)]);
    last = face;
  }
  return out.join(" ");
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function pickEvent(rng) {
  let roll = rng();
  for (const [id, weight] of EVENTS) {
    roll -= weight;
    if (roll <= 0) return id;
  }
  return "333";
}

const EVENT_BASE_MS = { "333": 22_000, "222": 5_000, "444": 85_000, pyram: 9_000, skewb: 8_000, "333oh": 38_000 };

/** Thời gian giải ~ log-normal quanh mốc của người đó; trình độ khác nhau giữa các tài khoản. */
export function solveMs(rng, skill, eventId) {
  const base = (EVENT_BASE_MS[eventId] ?? 22_000) * skill;
  const noise = Math.exp((rng() + rng() + rng() - 1.5) * 0.45);
  return Math.max(900, Math.round(base * noise));
}

export function demoAccounts(count, rng) {
  return Array.from({ length: count }, (_, index) => {
    const n = String(index + 1).padStart(3, "0");
    const skill = 0.45 + rng() * 1.9; // 0.45 = rất nhanh … 2.35 = mới tập
    return {
      email: `demo+${n}@${DEMO_DOMAIN}`,
      displayName: `${pick(rng, LAST)} ${pick(rng, FIRST)} ${n}`,
      bio: index % 3 === 0 ? "Tài khoản demo cho kiểm thử hiệu năng." : "",
      goalMs: index % 2 === 0 ? Math.round(EVENT_BASE_MS["333"] * skill * 0.8) : null,
      skill,
      activity: 0.25 + rng() * 0.75, // xác suất có mặt mỗi ngày
    };
  });
}

function hashDemoPassword() {
  const salt = randomBytes(16).toString("base64url");
  const key = scryptSync(DEMO_PASSWORD, salt, 64, { N: 16_384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return ["scrypt", 16_384, 8, 1, salt, key.toString("base64url")].join("$");
}

const dateKey = date => date.toISOString().slice(0, 10);

function buildCloudState(account, rng, days, now) {
  const timer = [];
  const sessions = [];
  const sessionIds = new Map();
  for (let d = days - 1; d >= 0; d -= 1) {
    if (rng() > account.activity) continue;
    const perDay = 8 + Math.floor(rng() * 30);
    for (let i = 0; i < perDay && timer.length < 450; i += 1) {
      const eventId = pickEvent(rng);
      if (!sessionIds.has(eventId)) {
        const id = `demo-${eventId}`;
        sessionIds.set(eventId, id);
        sessions.push({ id, name: `Phiên ${eventId}`, eventId, kind: "normal", createdAt: now - days * 86_400_000 });
      }
      const elapsedMs = solveMs(rng, account.skill, eventId);
      const dnf = rng() < 0.03;
      const createdAt = now - d * 86_400_000 - Math.floor(rng() * 40_000_000);
      timer.push({
        id: `demo-${timer.length}-${Math.floor(rng() * 1e6)}`,
        createdAt,
        elapsedMs,
        inspectionMs: 0,
        input: randomScramble(rng),
        inputKind: "scramble",
        moves: 0,
        penalty: dnf ? "DNF" : rng() < 0.05 ? "+2" : "none",
        solution: "",
        note: "",
        tags: [],
        phaseSplits: [],
        eventId,
        source: "timer",
        sessionId: sessionIds.get(eventId),
      });
    }
  }
  timer.sort((a, b) => b.createdAt - a.createdAt);
  return {
    schema: "cfop-account-cloud-state",
    schemaVersion: 2,
    version: 2,
    baseVersion: null,
    capturedAt: now,
    timer,
    sessions,
    lastLayer: { study: { records: {}, dailyGoal: 12 }, masteredCaseKeys: [] },
    bldProfile: { preferredAlgorithms: {}, memoRecords: {}, pairCards: {}, drillAttempts: [], reviewDays: [], audioEnabled: false, dailyGoal: 12 },
    bldLearningPath: { orientationDone: false, formulaDone: false, memoDone: false, sightedDone: false, selfCheckDone: false, reviewDone: false, lastStage: 0 },
  };
}

export async function clean(db) {
  const [result] = await db.query("DELETE FROM cfop_accounts WHERE email LIKE ?", [`%@${DEMO_DOMAIN}`]);
  return result.affectedRows;
}

async function insertMany(db, sql, rows, chunk = 500) {
  for (let i = 0; i < rows.length; i += chunk) {
    await db.query(sql, [rows.slice(i, i + chunk)]);
  }
}

export async function seed(db, { accounts: count = 100, days = 21 } = {}) {
  const rng = makeRng();
  const now = Date.now();
  await clean(db);

  const people = demoAccounts(count, rng);
  const passwordHash = hashDemoPassword();
  await insertMany(
    db,
    "INSERT INTO cfop_accounts (email, displayName, bio, goalMs, passwordHash, createdAt, lastSignedIn) VALUES ?",
    people.map(p => [p.email, p.displayName, p.bio, p.goalMs, passwordHash, new Date(now - days * 86_400_000), new Date(now - Math.floor(rng() * 3 * 86_400_000))])
  );
  const [rows] = await db.query("SELECT id, email FROM cfop_accounts WHERE email LIKE ? ORDER BY id", [`%@${DEMO_DOMAIN}`]);
  const idByEmail = new Map(rows.map(row => [row.email, row.id]));
  for (const p of people) p.id = idByEmail.get(p.email);

  // Trạng thái cloud: lịch sử solve của từng người.
  await insertMany(
    db,
    "INSERT INTO cfop_account_cloud_states (accountId, payload, version) VALUES ?",
    people.map(p => [p.id, JSON.stringify(buildCloudState(p, rng, days, now)), 2]),
    20
  );

  // Daily: mỗi ngày một phần người chơi nộp kết quả 333.
  const daily = [];
  for (let d = days - 1; d >= 0; d -= 1) {
    const day = dateKey(new Date(now - d * 86_400_000));
    for (const p of people) {
      if (rng() > p.activity * 0.8) continue;
      const dnf = rng() < 0.04;
      daily.push([p.id, day, "333", solveMs(rng, p.skill, "333"), dnf ? "DNF" : "none", "", new Date(now - d * 86_400_000 - Math.floor(rng() * 40_000_000))]);
    }
  }
  await insertMany(db, "INSERT IGNORE INTO cfop_daily_results (accountId, dateKey, eventId, elapsedMs, penalty, flags, submittedAt) VALUES ?", daily);
  // Bảng xếp hạng tuần đọc từ cfop_daily_week_bests, nên dựng lại thành tích tốt nhất của tuần cho tài khoản demo.
  if (people.length) {
    await db.query(
      `INSERT INTO cfop_daily_week_bests (accountId, weekStart, eventId, bestMs, days)
       SELECT accountId, DATE_FORMAT(STR_TO_DATE(dateKey, '%Y-%m-%d') - INTERVAL WEEKDAY(STR_TO_DATE(dateKey, '%Y-%m-%d')) DAY, '%Y-%m-%d'), eventId, MIN(effectiveMs), COUNT(*)
       FROM cfop_daily_results WHERE accountId IN (?) GROUP BY accountId, 2, eventId
       ON DUPLICATE KEY UPDATE bestMs = VALUES(bestMs), days = VALUES(days)`,
      [people.map(p => p.id)]
    );
  }

  // Phòng thi: hầu hết đã kết thúc, vài phòng đang chờ / đang thi.
  const roomCount = Math.max(6, Math.round(count / 4));
  let roundsTotal = 0;
  let resultsTotal = 0;
  for (let r = 0; r < roomCount; r += 1) {
    const host = pick(rng, people);
    const status = r < 2 ? "waiting" : r < 4 ? "active" : "finished";
    const eventId = pickEvent(rng);
    const ageMs = status === "finished" ? Math.floor(rng() * days * 86_400_000) : Math.floor(rng() * 3_600_000);
    const finishedAt = new Date(now - ageMs);
    const code = `D${String(r + 1).padStart(3, "0")}${randomBytes(2).toString("hex").toUpperCase()}`.slice(0, 10);
    const [roomInsert] = await db.query(
      "INSERT INTO cfop_competition_rooms (code, name, hostAccountId, status, format, eventId, maxPlayers, currentRound, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?)",
      [code, `Phòng demo ${r + 1}`, host.id, status, "ao5", eventId, 16, status === "waiting" ? 0 : 5, new Date(finishedAt.getTime() - 1_800_000), finishedAt]
    );
    const roomId = roomInsert.insertId;
    const size = 4 + Math.floor(rng() * 9);
    const members = [host, ...people.filter(p => p !== host).sort(() => rng() - 0.5).slice(0, size - 1)];
    await insertMany(
      db,
      "INSERT INTO cfop_competition_members (roomId, accountId, role, joinedAt, lastSeen) VALUES ?",
      members.map((m, i) => [roomId, m.id, "player", new Date(finishedAt.getTime() - 1_700_000), finishedAt])
    );
    if (status !== "waiting") {
      const rounds = status === "finished" ? 5 : 2;
      for (let s = 1; s <= rounds; s += 1) {
        const startedAt = new Date(finishedAt.getTime() - (rounds - s) * 300_000);
        const [roundInsert] = await db.query(
          "INSERT INTO cfop_competition_rounds (roomId, sequence, scramble, status, startedAt, completedAt) VALUES (?,?,?,?,?,?)",
          [roomId, s, randomScramble(rng), status === "finished" || s < rounds ? "finished" : "active", startedAt, status === "finished" || s < rounds ? new Date(startedAt.getTime() + 240_000) : null]
        );
        roundsTotal += 1;
        const results = members
          .filter(() => status === "finished" || s < rounds || rng() < 0.5)
          .map(m => [roundInsert.insertId, m.id, solveMs(rng, m.skill, eventId), 0, rng() < 0.04 ? "DNF" : "none", "", new Date(startedAt.getTime() + 60_000 + Math.floor(rng() * 150_000))]);
        resultsTotal += results.length;
        await insertMany(db, "INSERT INTO cfop_competition_results (roundId, accountId, elapsedMs, inspectionMs, penalty, flags, submittedAt) VALUES ?", results);
      }
      const chat = members.slice(0, 4).map((m, i) => [roomId, m.id, ["Chúc mọi người thi tốt!", "Scramble này khó quá.", "GG!", "Đợi mình một chút nhé."][i], new Date(finishedAt.getTime() - 900_000 + i * 60_000)]);
      await insertMany(db, "INSERT INTO cfop_competition_messages (roomId, accountId, content, createdAt) VALUES ?", chat);
    }
  }

  return { accounts: people.length, dailyResults: daily.length, rooms: roomCount, rounds: roundsTotal, results: resultsTotal, solves: undefined };
}

async function main() {
  loadEnv();
  const [command = "seed", ...rest] = process.argv.slice(2);
  const flag = (name, fallback) => {
    const at = rest.indexOf(`--${name}`);
    return at >= 0 ? Number(rest[at + 1]) : fallback;
  };
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Thiếu DATABASE_URL (chạy pnpm db:setup hoặc đặt trong .env.local).");
  assertLocalDatabase(url);
  const db = await createConnection(mysqlOptions(url));
  try {
    if (command === "clean") {
      console.log(`Đã xoá ${await clean(db)} tài khoản demo cùng dữ liệu liên quan.`);
    } else if (command === "seed") {
      console.log(JSON.stringify(await seed(db, { accounts: flag("accounts", 100), days: flag("days", 21) }), null, 2));
      console.log(`Đăng nhập thử: demo+001@${DEMO_DOMAIN} / ${DEMO_PASSWORD}`);
    } else {
      throw new Error(`Lệnh không rõ: ${command} (dùng seed hoặc clean).`);
    }
  } finally {
    await db.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    console.error(error.message);
    process.exit(1);
  });
}
