import { expect, test, type BrowserContext } from "@playwright/test";
import { Fail, mockTrpc, serverDown } from "./helpers/mockTrpc";

/**
 * Mạng chập chờn khi trang đã có nội dung: bài, tin nhắn, bảng hạng đã tải phải còn đó, chữ đang gõ không mất.
 * Nội dung mà tài khoản vừa hết quyền xem thì vẫn phải ẩn. Mọi phản hồi máy chủ đều giả.
 */

const account = { id: 731, email: "fixture@example.test", displayName: "Fixture", avatarUrl: "", bio: "", goalMs: null, wcaId: null, isAdmin: false };
const post = (id: number) => ({
  id, author: { id: 900 + id, displayName: `Người viết ${id}`, avatarUrl: null }, achievement: { kind: "text" }, text: `Bài số ${id}`, images: [],
  createdAt: "2026-12-20T00:00:00.000Z", editedAt: null, likeCount: 0, reactions: { like: 0, haha: 0, wow: 0 }, myReaction: null, commentCount: 0,
  likedByMe: false, poll: null, mine: false, canEdit: false, canDelete: false, saved: false, canShare: true, shared: null, group: null, mentions: [],
});
const message = (id: number, content: string, mine = false) => ({
  id, author: { id: mine ? 731 : 950, displayName: mine ? "Fixture" : "Lan", avatarUrl: "" }, content, hidden: false, recalled: false, image: null,
  createdAt: "2026-12-21T00:00:00.000Z", mine, reactions: { like: 0, haha: 0, wow: 0 }, myReaction: null, replyTo: null,
  mentions: [], mentionsMe: false, pinned: false, forwarded: false, edited: false, canEdit: false,
});
const thread = {
  id: 10, kind: "direct", person: { id: 910, displayName: "Lan", avatarUrl: "", wcaId: null, isPrivate: false, canSend: true }, online: false, group: null,
  canSend: true, reads: [], muted: false, mutedUntil: null, lastRead: 99, pins: [], canPin: false,
};
const solve = (ms: number) => ({ ms, penalty: "none" });
const competition = {
  id: 7, groupId: 5, groupName: "Câu lạc bộ thử", groupJoinPolicy: "open", name: "Giải giao lưu", heldOn: "2026-12-20", canManage: true,
  events: [{ eventId: "333", format: "ao5" }],
  competitors: [{ id: 1, name: "An" }, { id: 2, name: "Bình" }],
  results: [{ competitorId: 1, eventId: "333", attempts: [solve(10010), solve(11020), solve(12030), solve(13040), solve(14050)] }],
};

type State = { fail: Fail | null; hold: Promise<void> | null; sent: string[] };

async function fixture(context: BrowserContext) {
  const state: State = { fail: null, hold: null, sent: [] };
  await mockTrpc(context, async (name, input) => {
    if (name === "cfopAccount.me") return account;
    if (name === "feed.explore") {
      if (!input.cursor) return { posts: [post(1), post(2)], nextCursor: 2 };
      return state.fail ?? { posts: [post(3)], nextCursor: null };
    }
    if (name === "chat.thread") return state.fail ?? thread;
    if (name === "chat.messages") return state.fail ?? { messages: [message(50, "Chào bạn"), ...state.sent.map((text, at) => message(60 + at, text, true))].reverse(), nextCursor: null };
    if (name === "chat.send") {
      await state.hold;
      state.sent.push(input.content);
      return { id: 60 };
    }
    if (name === "groupComps.get") return state.fail ?? competition;
    return undefined;
  });
  await context.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
  return state;
}

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test("tải thêm bài hỏng thì bài đã đọc còn nguyên, bấm lại là tải tiếp", async ({ page, context }) => {
  const state = await fixture(context);
  await page.goto("/community/explore");
  await expect(page.getByRole("article")).toHaveCount(2);
  state.fail = serverDown;
  await page.getByRole("button", { name: "Xem thêm", exact: true }).click();
  await expect(page.getByRole("main").getByRole("button", { name: "Thử lại" })).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole("article")).toHaveCount(2);
  state.fail = null;
  await page.getByRole("main").getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByRole("article")).toHaveCount(3);
});

test("mất kết nối giữa lúc trò chuyện: tin cũ và chữ đang gõ còn đó, có mạng lại thì chạy tiếp", async ({ page, context }) => {
  test.slow();
  const state = await fixture(context);
  await page.goto("/community/chat/10");
  const field = page.getByRole("textbox", { name: "Tin nhắn" });
  await field.fill("đang viết dở");
  state.fail = serverDown;
  await expect(page.getByText("Chưa cập nhật được")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("Chào bạn")).toBeVisible();
  await expect(field).toHaveValue("đang viết dở");
  await expect(field).toBeFocused();
  state.fail = null;
  await page.getByRole("main").getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByText("Chưa cập nhật được")).toHaveCount(0);
  await expect(field).toHaveValue("đang viết dở");
});

test("hết quyền xem cuộc trò chuyện thì tin nhắn ẩn ngay", async ({ page, context }) => {
  test.slow();
  const state = await fixture(context);
  await page.goto("/community/chat/10");
  await expect(page.getByText("Chào bạn")).toBeVisible();
  state.fail = new Fail("NOT_FOUND", 404);
  await expect(page.getByText("Chào bạn")).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByRole("textbox", { name: "Tin nhắn" })).toHaveCount(0);
});

test("gõ tiếp trong lúc tin trước đang gửi thì chữ mới không bị xoá theo", async ({ page, context }) => {
  const state = await fixture(context);
  let release = () => {};
  state.hold = new Promise(resolve => { release = resolve; });
  await page.goto("/community/chat/10");
  const field = page.getByRole("textbox", { name: "Tin nhắn" });
  await field.fill("tin một");
  await field.press("Enter");
  await field.press("End");
  await field.pressSequentially(" tin hai");
  release();
  await expect.poll(() => state.sent).toEqual(["tin một"]);
  await expect(field).toHaveValue("tin hai");
});

test("đang nhập giờ ở giải CLB mà mất mạng: ô đã gõ và bảng hạng còn nguyên", async ({ page, context }) => {
  test.slow();
  const state = await fixture(context);
  await page.goto("/community/g/5/comps/7?event=333");
  await page.getByRole("button", { name: /Bình/ }).click();
  const first = page.getByRole("dialog").getByRole("textbox", { name: /Lượt 1/ });
  await first.fill("12.34");
  state.fail = serverDown;
  // Trang tự tải lại 20 giây một lần.
  await expect(page.getByText("Chưa cập nhật được")).toBeAttached({ timeout: 60_000 });
  await expect(first).toHaveValue("12.34");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-standing-row]")).toHaveCount(2);
});
