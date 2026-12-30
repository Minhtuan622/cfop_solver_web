import type { BrowserContext, Page } from "@playwright/test";

/** Lỗi máy chủ giả cho một lệnh tRPC. `offline` là đứt mạng: cả gói yêu cầu hỏng. */
export class Fail {
  constructor(
    readonly code: string,
    readonly httpStatus: number,
    readonly message = "Không tải được"
  ) {}
}
export const serverDown = new Fail("INTERNAL_SERVER_ERROR", 500);

type Input = Record<string, never> & Record<string, any>;
export type Reply = (name: string, input: Input) => unknown;

/**
 * Trả lời mọi lệnh tRPC bằng dữ liệu giả, không chạm máy chủ hay cơ sở dữ liệu.
 * `reply` trả `undefined` thì dùng câu trả lời trống an toàn; trả hay ném `Fail` thì lệnh đó lỗi.
 */
export async function mockTrpc(target: BrowserContext | Page, reply: Reply) {
  const calls: { name: string; input: Input }[] = [];
  await target.route("**/api/trpc/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const names = decodeURIComponent(url.pathname.replace(/^.*\/api\/trpc\//, "")).split(",");
    const gzip = (await request.allHeaders())["content-encoding"] === "gzip";
    const raw = request.method() === "POST" ? (gzip ? null : request.postData()) : url.searchParams.get("input");
    const inputs = raw ? JSON.parse(raw) : {};
    const body = await Promise.all(
      names.map(async (name, index) => {
        const input = ((inputs[String(index)] ?? inputs)?.json ?? {}) as Input;
        calls.push({ name, input });
        let value: unknown;
        try {
          value = await reply(name, input);
        } catch (error) {
          value = error;
        }
        if (value instanceof Fail)
          return { error: { json: { message: value.message, code: -32603, data: { code: value.code, httpStatus: value.httpStatus } } } };
        return { result: { data: { json: value === undefined ? empty(name) : value } } };
      })
    );
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(body) }).catch(() => undefined);
  });
  await target.route("**/api/chat/events", route => route.fulfill({ status: 204 }));
  return calls;
}

const LISTS = new Set([
  "notifications.list", "chat.conversations", "alerts.feed", "groups.mine", "groups.events", "awards.forAccount", "podium.badges",
  "wca.countries", "wca.competitions", "admin.reports", "admin.lockedAccounts", "cfopAccount.identities",
]);

function empty(name: string): unknown {
  if (LISTS.has(name)) return [];
  if (/^feed\.(home|explore|saved|tag|account|group|search)$/.test(name)) return { posts: [], nextCursor: null };
  if (name === "feed.top") return { posts: [] };
  if (name === "feed.trendingTags") return { tags: [] };
  if (name === "cfopAccount.cloudState.save") return { revision: 1, updatedAt: "2026-12-27T00:00:00.000Z" };
  if (name === "cfopAccount.background.get") return { updatedAt: null, image: null };
  if (name === "push.config") return { enabled: false, publicKey: null, native: { android: false, ios: false } };
  if (/unreadCount$/.test(name)) return 0;
  return null;
}
