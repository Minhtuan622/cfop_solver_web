// Mô phỏng ~100 người dùng trong một ngày lên một server ĐANG CHẠY (local).
//
//   node scripts/load-demo.mjs [--base http://localhost:3002] [--users 100] [--peak 40] [--out tmp/load-report.json]
//
// Cần: pnpm db:setup && pnpm db:seed, rồi `pnpm build` và chạy server với TRUST_PROXY=1 để mỗi người
// dùng ảo có X-Forwarded-For riêng (giới hạn đăng nhập tính theo địa chỉ IP).
// Mỗi người dùng ảo: mở trang, đăng nhập, rồi đọc Daily / xếp hạng / lịch sử phòng, đồng bộ cloud, nộp Daily.
// Ba pha: nền (ít người cùng lúc), cao điểm, đột biến (mọi người cùng vào một lúc).
import { randomInt } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { performance } from "node:perf_hooks";

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? args[at + 1] : fallback;
};
const BASE = flag("base", "http://localhost:3002").replace(/\/$/, "");
const USERS = Number(flag("users", 100));
const PEAK = Number(flag("peak", 40));
const OUT = flag("out", "tmp/load-report.json");
const PASSWORD = "DemoPass123!";

const knownIds = []; // id tài khoản đã thấy, dùng cho playerHistory
const stats = new Map(); // nhãn -> { ms: number[], status: Map<number, number>, errors: number }
function record(label, ms, status, ok) {
  const entry = stats.get(label) ?? { ms: [], status: new Map(), errors: 0 };
  entry.ms.push(ms);
  entry.status.set(status, (entry.status.get(status) ?? 0) + 1);
  if (!ok) entry.errors += 1;
  stats.set(label, entry);
}

function ip(index) {
  return `10.${Math.floor(index / 250) % 250}.${index % 250}.${(index * 7) % 250 + 1}`;
}

async function timed(label, user, run, expected = [200]) {
  const started = performance.now();
  let status = 0;
  try {
    const response = await run();
    status = response.status;
    const body = await response.text();
    record(label, performance.now() - started, status, expected.includes(status));
    return { status, body, headers: response.headers };
  } catch (error) {
    record(label, performance.now() - started, 0, false);
    return { status: 0, body: String(error), headers: new Headers() };
  }
}

function trpcGet(user, path, input) {
  const query = input === undefined ? "" : `?input=${encodeURIComponent(JSON.stringify({ json: input }))}`;
  return fetch(`${BASE}/api/trpc/${path}${query}`, { headers: user.headers() });
}
function trpcPost(user, path, input) {
  return fetch(`${BASE}/api/trpc/${path}`, {
    method: "POST",
    headers: { ...user.headers(), "content-type": "application/json" },
    body: JSON.stringify({ json: input }),
  });
}

function makeUser(index) {
  const user = {
    index,
    email: `demo+${String(index + 1).padStart(3, "0")}@cfop-demo.test`,
    cookie: "",
    headers() {
      return { "x-forwarded-for": ip(index), ...(user.cookie ? { cookie: user.cookie } : {}) };
    },
  };
  return user;
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const think = (min, max) => sleep(min + Math.random() * (max - min));

async function session(index) {
  const user = makeUser(index);
  // Trang tĩnh: HTML rồi vài tài nguyên.
  await timed("GET /", user, () => fetch(`${BASE}/`, { headers: user.headers() }));
  await think(20, 80);

  const login = await timed("account.login", user, () => trpcPost(user, "cfopAccount.login", { email: user.email, password: PASSWORD }));
  const cookie = login.headers.get("set-cookie");
  if (login.status !== 200 || !cookie) return;
  user.cookie = cookie.split(";")[0];

  const me = await timed("account.me", user, () => trpcGet(user, "cfopAccount.me"));
  try {
    const id = JSON.parse(me.body).result.data.json?.id;
    if (Number.isInteger(id)) knownIds.push(id);
  } catch {
    /* bỏ qua */
  }
  const cloud = await timed("cloudState.get", user, () => trpcGet(user, "cfopAccount.cloudState.get"));
  await think(30, 120);

  await Promise.all([
    timed("daily.today", user, () => trpcGet(user, "daily.today")),
    timed("daily.scramble", user, () => trpcGet(user, "daily.scramble", { eventId: "333" })),
    timed("daily.leaderboard(day)", user, () => trpcGet(user, "daily.leaderboard", { eventId: "333", period: "day" })),
    timed("daily.me", user, () => trpcGet(user, "daily.me")),
  ]);
  await think(30, 150);

  await Promise.all([
    timed("competition.leaderboard(week)", user, () => trpcGet(user, "competition.leaderboard", { period: "week", eventId: null })),
    timed("competition.listMine", user, () => trpcGet(user, "competition.listMine")),
    timed("competition.history", user, () => trpcGet(user, "competition.history")),
  ]);
  await think(30, 150);

  if (Math.random() < 0.5)
    await timed("daily.leaderboard(week)", user, () => trpcGet(user, "daily.leaderboard", { eventId: "333", period: "week" }));
  if (Math.random() < 0.35) {
    await timed("competition.playerHistory", user, () => trpcGet(user, "competition.playerHistory", { accountId: knownIds.length ? knownIds[randomInt(knownIds.length)] : 1 }));
  }

  // Nộp Daily (409 nếu hôm nay đã nộp là bình thường) và đồng bộ cloud (ghi payload lớn).
  await timed("daily.submit", user, () => trpcPost(user, "daily.submit", { eventId: "333", elapsedMs: 9_000 + Math.floor(Math.random() * 30_000), penalty: "none", inspectionMs: 0 }), [200, 409]);
  if (cloud.status === 200 && Math.random() < 0.6) {
    try {
      const payload = JSON.parse(cloud.body).result.data.json;
      const saved = { ...payload.payload, capturedAt: Date.now(), baseVersion: payload.revision ?? null };
      await timed("cloudState.save", user, () => trpcPost(user, "cfopAccount.cloudState.save", saved), [200, 409]);
    } catch {
      /* bỏ qua nếu phản hồi không đúng dạng */
    }
  }
}

async function phase(name, total, concurrency, gap) {
  const started = performance.now();
  let next = 0;
  const errorsBefore = [...stats.values()].reduce((sum, entry) => sum + entry.errors, 0);
  const workers = Array.from({ length: concurrency }, async () => {
    while (next < total) {
      const index = next++ % USERS;
      await session(index);
      if (gap) await think(gap * 0.5, gap * 1.5);
    }
  });
  await Promise.all(workers);
  const errors = [...stats.values()].reduce((sum, entry) => sum + entry.errors, 0) - errorsBefore;
  const seconds = (performance.now() - started) / 1000;
  console.log(`Pha ${name}: ${total} phiên, ${concurrency} cùng lúc, ${seconds.toFixed(1)} giây, ${errors} lỗi.`);
  return { name, sessions: total, concurrency, seconds, errors };
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

async function main() {
  const probe = await fetch(`${BASE}/`).catch(() => null);
  if (!probe || probe.status !== 200) throw new Error(`Không gọi được ${BASE}. Hãy chạy server trước.`);
  const phases = [];
  phases.push(await phase("nền", Math.round(USERS * 0.4), 5, 200));
  phases.push(await phase("cao điểm", Math.round(USERS * 1.2), Math.max(10, Math.round(PEAK / 2)), 50));
  phases.push(await phase("đột biến", USERS, PEAK, 0));

  const endpoints = [...stats.entries()].map(([label, entry]) => {
    const sorted = [...entry.ms].sort((a, b) => a - b);
    return {
      label,
      count: sorted.length,
      errors: entry.errors,
      p50: Math.round(percentile(sorted, 50)),
      p95: Math.round(percentile(sorted, 95)),
      p99: Math.round(percentile(sorted, 99)),
      max: Math.round(sorted[sorted.length - 1] ?? 0),
      status: Object.fromEntries(entry.status),
    };
  });
  endpoints.sort((a, b) => b.p95 - a.p95);
  console.table(endpoints.map(({ status, ...rest }) => ({ ...rest, status: JSON.stringify(status) })));
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify({ base: BASE, users: USERS, peak: PEAK, phases, endpoints }, null, 2));
  console.log(`Đã ghi ${OUT}`);
}

main().catch(error => {
  console.error(error.message);
  process.exit(1);
});
