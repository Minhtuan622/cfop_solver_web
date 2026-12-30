import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";

/** Cộng đồng: lời mời đăng nhập, tên liên kết, hàng lệnh dưới bài, ô soạn tin, đầu nhóm và thảo luận giải WCA. */

const account = { id: 731, email: "fixture@example.test", displayName: "Fixture", avatarUrl: "", bio: "", goalMs: null, wcaId: null, isAdmin: false };
const LONG_NAME = "Câu lạc bộ Rubik thành phố Hồ Chí Minh và các tỉnh lân cận mùa giải cuối năm";

const post = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  author: { id: 900 + id, displayName: `Người viết ${id}`, avatarUrl: null },
  achievement: { kind: "text" },
  text: `Bài số ${id}. `.repeat(12),
  images: [],
  createdAt: "2026-12-20T00:00:00.000Z",
  editedAt: null,
  likeCount: 1234,
  reactions: { like: 1200, haha: 30, wow: 4 },
  myReaction: null,
  commentCount: 1000,
  likedByMe: false,
  poll: null,
  mine: false,
  canEdit: false,
  canDelete: false,
  saved: false,
  canShare: true,
  shared: null,
  group: null,
  mentions: [],
  ...extra,
});

const comment = {
  id: 1, parentId: null, author: { id: 950, displayName: "Người bình luận", avatarUrl: null }, content: "Hay quá", mentions: [],
  createdAt: "2026-12-21T00:00:00.000Z", editedAt: null, likeCount: 0, likedByMe: false, mine: false, canEdit: false, canDelete: false,
};

const message = (id: number, content: string) => ({
  id, author: { id: 950, displayName: "Lan", avatarUrl: "" }, content, hidden: false, recalled: false, image: null,
  createdAt: "2026-12-21T00:00:00.000Z", mine: false, reactions: { like: 0, haha: 0, wow: 0 }, myReaction: null, replyTo: null,
  mentions: [], mentionsMe: false, pinned: false, forwarded: false, edited: false, canEdit: false,
});

const conversation = (id: number) => ({
  id,
  kind: id === 30 ? "group" : "direct",
  person: id === 30 ? null : { id: 900 + id, displayName: id === 10 ? "Lan" : "Huy", avatarUrl: "", wcaId: null, isPrivate: false, canSend: true },
  online: false,
  group: id === 30 ? { id: 5, name: LONG_NAME, memberCount: 12 } : null,
  canSend: true, reads: [], muted: false, mutedUntil: null, lastRead: 99, pins: [], canPin: false,
});

const group = { id: 5, name: LONG_NAME, description: "Giới thiệu rất dài của nhóm. ".repeat(12), joinPolicy: "open", memberCount: 12, myRole: "member", canRead: true, invited: false };

type Options = { signedIn?: boolean; competition?: "error" | "ok"; sessions?: boolean; privateGroup?: boolean; groupDiscovery?: boolean; sharedSolves?: boolean };

async function fixture(context: BrowserContext, { signedIn = true, competition = "error", sessions = false, privateGroup = false, groupDiscovery = false, sharedSolves = false }: Options = {}) {
  const state = { sent: [] as unknown[], competition, saved: [1, 2, 3], eventReads: 0, groupSearches: [] as { query: string; excludeJoined?: boolean }[] };
  const joinedGroups = Array.from({ length: 20 }, (_, index) => ({ ...group, id: 100 + index, name: `Joined Club ${index}`, role: "member" }));
  const eligible = { ...group, id: 999, name: "Eligible club", memberCount: 1 };
  await context.route("**/api/trpc/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const names = decodeURIComponent(url.pathname.replace("/api/trpc/", "")).split(",");
    const raw = request.method() === "POST" ? request.postData() : url.searchParams.get("input");
    const inputs = raw ? JSON.parse(raw) : {};
    const results = names.map((name, index) => {
      const input = (inputs[String(index)] ?? inputs)?.json ?? {};
      const error = (code: string, httpStatus: number) => ({ error: { json: { message: "Không tải được", code: -32603, data: { code, httpStatus } } } });
      let json: unknown = null;
      if (name === "cfopAccount.me") json = signedIn ? account : null;
      if (name === "feed.explore") json = { posts: sharedSolves ? [
        post(1, { text: "Video fixture", achievement: { kind: "solve", eventId: "333", scramble: "R U", solution: "U' R L' R' L R'", elapsedMs: 1800,
          penalty: "none", moves: 6, splits: [], source: "video" } }),
        post(2, { text: "Smart fixture", achievement: { kind: "solve", eventId: "333", scramble: "R U", solution: "U' R'", elapsedMs: 2500,
          penalty: "none", moves: 2, splits: [{ phase: "PLL", ms: 2300 }], source: "smartcube" } }),
        post(3, { text: "Legacy fixture", achievement: { kind: "solve", eventId: "333", scramble: "R U", solution: "U' R'", elapsedMs: 2500,
          penalty: "none", moves: 2, splits: [{ phase: "PLL", ms: 2300 }] } }),
      ] : Array.from({ length: 12 }, (_, at) => post(at + 1)), nextCursor: null };
      if (name === "feed.saved") json = { posts: state.saved.map(id => post(id, { saved: true })), nextCursor: null };
      if (name === "feed.save") { state.saved = state.saved.filter(id => id !== input.postId); json = { saved: input.saved }; }
      if (name === "feed.post") json = post(1, { achievement: { kind: "share" }, shared: post(2) });
      if (name === "feed.comments") json = { comments: [comment], nextCursor: null };
      if (name === "feed.tag" || name === "feed.account" || name === "feed.group") json = { posts: [], nextCursor: null };
      if (name === "feed.top") json = { posts: [] };
      if (name === "feed.trendingTags") json = { tags: [] };
      if (name === "social.privacy") json = { province: "", isPrivate: true, messagePolicy: "everyone", activityVisibility: "everyone", autoPostAchievements: true };
      if (name === "groups.get") json = privateGroup ? { ...group, joinPolicy: "invite", myRole: null, canRead: false } : group;
      if (name === "chat.group") json = { conversationId: 30 };
      if (name === "chat.thread") json = conversation(input.conversationId);
      if (name === "chat.messages") json = { messages: [message(50, "Chào bạn")], nextCursor: null };
      if (name === "chat.send") { state.sent.push(input); json = { id: 60 }; }
      if (name === "cfopAccount.cloudState.save") json = { revision: 1, updatedAt: "2026-12-27T00:00:00.000Z" };
      if (name === "cfopAccount.background.get") json = { updatedAt: null, image: null };
      if (name === "push.config") json = { enabled: false, publicKey: null, native: { android: false, ios: false } };
      if (name === "notifications.unreadCount" || name === "chat.unreadCount") json = 0;
      if (["notifications.list", "chat.conversations", "alerts.feed", "groups.mine", "groups.events"].includes(name)) json = [];
      if (name === "groups.invites") json = [];
      if (groupDiscovery && name === "groups.mine") json = joinedGroups;
      if (groupDiscovery && name === "groups.search") {
        state.groupSearches.push(input);
        // Model the old cap before client-side membership filtering.
        json = input.excludeJoined === true ? [eligible] : joinedGroups;
      }
      if (name === "groups.events") {
        state.eventReads++;
        if (sessions) json = [11,12].map(id => ({ id, title: "Practice " + id, place: "Club", startsAt: "2027-01-01T12:00:00.000Z",
          going: false, goingCount: 1, canEdit: false, canDelete: false, creator: { id: 731, displayName: "Fixture" } }));
      }
      if (name === "social.profile") return error("NOT_FOUND", 404);
      if (name === "wca.competitionInfo") {
        if (state.competition === "error") return error("SERVICE_UNAVAILABLE", 503);
        json = { id: input.id };
      }
      return { result: { data: { json } } };
    });
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(results) });
  });
  await context.route("**/api/chat/events", route => route.fulfill({ status: 204 }));
  await context.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
  return state;
}

/** Điểm giữa nút nhận được chạm và cả nút nằm trong bề ngang của thẻ chứa nó. */
const usable = (target: Locator) =>
  target.evaluate(element => {
    element.scrollIntoView({ block: "center", behavior: "instant" });
    const box = element.getBoundingClientRect();
    const card = element.closest("article")!.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return { hit: Boolean(hit && element.contains(hit)), inside: box.left >= card.left - 1 && box.right <= card.right + 1 };
  });

const nameViolations = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).include("#main-content").withRules(["link-name", "label"]).analyze();
  return violations.flatMap(violation => violation.nodes.map(node => `${violation.id}: ${node.html.slice(0, 120)}`));
};

test("người nhận mở đúng khung lời giải video và smart cube từ bài chia sẻ", async ({ page, context }) => {
  await fixture(context, { signedIn: false, sharedSolves: true });
  await page.goto("/community/explore");
  const video = page.getByRole("article").filter({ hasText: "Video fixture" });
  await expect(video.getByText("6 nước quy đổi")).toBeVisible();
  await expect(video.getByText(/Thời gian đã đánh dấu.*1.80/)).toBeVisible();
  await expect(video.getByText("PLL", { exact: true })).toHaveCount(0);
  const legacy = page.getByRole("article").filter({ hasText: "Legacy fixture" });
  await expect(legacy.getByText("PLL", { exact: true })).toBeVisible();
  const legacyHref = await legacy.getByRole("link", { name: "Xem lại 3D" }).getAttribute("href");
  const legacyQuery = new URL(legacyHref!, page.url()).searchParams;
  expect(legacyQuery.has("source")).toBe(false);
  expect(legacyQuery.has("frame")).toBe(false);

  await video.getByRole("link", { name: "Xem lại 3D" }).click();
  await expect(page.getByRole("button", { name: "Phát lời giải" })).toBeEnabled();
  expect(new URL(page.url()).searchParams.get("frame")).toBe("wca");
  expect(new URL(page.url()).searchParams.get("source")).toBe("video");
  const stats = page.getByRole("region", { name: "Thông số" });
  await expect(stats.getByText("Số nước quy đổi")).toBeVisible();
  await expect(stats.getByText("TPS", { exact: true })).toHaveCount(0);

  await page.goto("/community/explore");
  const smart = page.getByRole("article").filter({ hasText: "Smart fixture" });
  await expect(smart.getByText("PLL", { exact: true })).toBeVisible();
  await smart.getByRole("link", { name: "Xem lại 3D" }).click();
  await expect(page.getByRole("button", { name: "Phát lời giải" })).toBeEnabled();
  expect(new URL(page.url()).searchParams.get("frame")).toBe("wca");
  expect(new URL(page.url()).searchParams.has("source")).toBe(false);
  await expect(stats.getByText("TPS", { exact: true })).toBeVisible();
  await expect(stats.getByRole("definition").filter({ hasText: /^0.80$/ })).toBeVisible();
});

test("khám phá được CLB khác dù đã tham gia 20 nhóm đầu bảng kết quả", async ({ page, context }) => {
  const state = await fixture(context, { groupDiscovery: true });
  await page.goto("/community/groups");
  await expect(page.getByRole("link", { name: /Eligible club/ })).toBeVisible();
  await expect.poll(() => state.groupSearches.some(input => input.query === "" && input.excludeJoined === true)).toBe(true);
  await page.getByRole("searchbox").fill("Eligible");
  await expect.poll(() => state.groupSearches.some(input => input.query === "Eligible" && input.excludeJoined === true)).toBe(true);
  await expect(page.getByRole("link", { name: /Eligible club/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Joined Club 0(?: |$)/ })).toHaveCount(1);
});

test("mở đúng buổi tập được liên kết và giữ đường dẫn trong tệp lịch", async ({ page, context }) => {
  await fixture(context, { sessions: true });
  await page.goto("/community/g/5?event=12");
  await expect(page.locator("#group-event-row-5-12")).toBeFocused();
  await expect(page.locator("#group-event-row-5-11")).not.toBeFocused();
  await page.getByRole("button", { name: "Tuỳ chọn cho buổi tập Practice 12", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "Thêm vào lịch", exact: true }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("buoi-tap-12.ics");
  const content = await readFile((await download.path())!, "utf8");
  expect(content).toContain(`URL:${new URL(page.url()).origin}/community/g/5?event=12\r\n`);
  expect(content).toContain("UID:group-event-12@cfopsolver");
  expect(content).toContain("DTSTART:20270101T120000Z\r\nDTEND:20270101T140000Z");
  expect(content).toContain("TRIGGER:-PT1H");
  for (const href of ["/community/g/5?event=999", "/community/g/5?event=12.0", "/community/g/5?event=11&event=12", "/community/g/5"]) {
    await page.goto(href);
    await expect(page.getByText("Practice 12", { exact: true })).toBeVisible();
    await expect(page.locator("#group-event-row-5-12")).not.toBeFocused();
    await expect(page.locator("#group-event-row-5-11")).not.toBeFocused();
  }
});
test("liên kết buổi tập không mở danh sách nhóm nếu khách không có quyền đọc", async ({ page, context }) => {
  const state = await fixture(context, { sessions: true, privateGroup: true, signedIn: false });
  await page.goto("/community/g/5?event=12");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(LONG_NAME);
  await expect(page.getByText("Practice 12", { exact: true })).toHaveCount(0);
  expect(state.eventReads).toBe(0);
});

test.describe("điện thoại", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("khách thấy lời mời đăng nhập đúng mục, đóng hộp vẫn ở nguyên trang", async ({ page, context }) => {
    await fixture(context, { signedIn: false });
    for (const [path, title] of [
      ["/community/friends", "Đăng nhập để kết bạn"],
      ["/community/groups", "Đăng nhập để tham gia nhóm"],
      ["/community/messages", "Đăng nhập để xem tin nhắn"],
      ["/community/saved", "Đăng nhập để xem bài đã lưu"],
      ["/community/chat/10", "Đăng nhập để xem tin nhắn"],
    ] as const) {
      await page.goto(path);
      await expect(page.getByText(title, { exact: true })).toBeVisible();
    }
    await page.goto("/community/saved");
    await page.getByRole("main").getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/\/community\/saved$/);
    // Khám phá vẫn công khai.
    await page.goto("/community/explore");
    await expect(page.getByRole("article").first()).toBeVisible();
  });

  test("liên kết ảnh đại diện và ô chọn ảnh đều có tên", async ({ page, context }) => {
    await fixture(context);
    await page.goto("/community/p/1");
    await expect(page.getByText("Hay quá")).toBeVisible();
    for (const name of ["Người viết 1", "Người viết 2", "Người bình luận"])
      await expect(page.getByRole("link", { name: `Xem hồ sơ của ${name}`, exact: true })).toHaveCount(1);
    expect(await nameViolations(page)).toEqual([]);
    for (const path of ["/community/explore", "/community/chat/10", "/community/g/5?tab=chat"]) {
      await page.goto(path);
      await expect(path.includes("explore") ? page.getByRole("article").first() : page.getByRole("textbox", { name: "Tin nhắn" })).toBeVisible();
      expect(await nameViolations(page), path).toEqual([]);
    }
  });

  test("đổi cuộc trò chuyện không mang nháp sang người khác, quay lại vẫn còn", async ({ page, context }) => {
    const state = await fixture(context);
    await page.goto("/community/chat/10");
    const field = page.getByRole("textbox", { name: "Tin nhắn" });
    await field.fill("viết cho Lan");
    // Đổi đường dẫn trong app, không tải lại trang.
    const open = (path: string) => page.evaluate(next => { window.history.pushState(null, "", next); }, path);
    await open("/community/chat/20");
    await expect(page.getByRole("main").getByText("Huy")).toBeVisible();
    await expect(field).toHaveValue("");
    await open("/community/chat/10");
    await expect(page.getByRole("main").getByText("Lan").first()).toBeVisible();
    await expect(field).toHaveValue("viết cho Lan");
    expect(state.sent).toEqual([]);
  });

  test("ô soạn cao dần tới khoảng năm dòng rồi cuộn bên trong, nút Gửi vẫn chạm được", async ({ page, context }) => {
    await fixture(context);
    for (const path of ["/community/chat/10", "/community/g/5?tab=chat"]) {
      await page.goto(path);
      const field = page.getByRole("textbox", { name: "Tin nhắn" });
      await expect(field).toBeVisible();
      const height = () => field.evaluate(element => element.getBoundingClientRect().height);
      const one = await height();
      await field.fill("một\nhai\nba");
      await expect.poll(height).toBeGreaterThan(one + 20);
      await field.fill(Array.from({ length: 30 }, (_, at) => `dòng ${at}`).join("\n"));
      await expect.poll(height).toBeGreaterThan(100);
      expect(await height()).toBeLessThanOrEqual(141);
      expect(await field.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
      const send = page.getByRole("main").getByRole("button", { name: "Gửi", exact: true });
      const box = (await send.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(844);
      await field.fill("");
      await expect.poll(height).toBeLessThanOrEqual(one + 1);
    }
  });

  test("bàn phím phủ lên trang thì ô soạn vẫn nằm trên bàn phím", async ({ page, context }) => {
    await fixture(context);
    await page.goto("/community/chat/10");
    const field = page.getByRole("textbox", { name: "Tin nhắn" });
    await expect(field).toBeVisible();
    // Mô phỏng Safari: chỉ visualViewport thấp đi, trang giữ nguyên chiều cao.
    await page.evaluate(() => {
      Object.defineProperty(window.visualViewport!, "height", { configurable: true, get: () => 509 });
      window.visualViewport!.dispatchEvent(new Event("resize"));
    });
    await field.focus();
    await expect(page.locator("html")).toHaveAttribute("data-kb", "open");
    await expect.poll(() => field.evaluate(element => element.getBoundingClientRect().bottom)).toBeLessThanOrEqual(509);
  });

  test("mục Trò chuyện của nhóm tên dài thấy ngay ô soạn; tên mục là nút đổi mục", async ({ page, context }) => {
    await fixture(context);
    await page.goto("/community/g/5");
    await expect(page.locator("[data-group-header='full']")).toBeVisible();
    await expect(page.getByText(/Giới thiệu rất dài/)).toBeVisible();
    await page.getByRole("button", { name: "Đổi mục nhóm, hiện tại Bài viết" }).click();
    await page.getByRole("radio", { name: "Trò chuyện" }).click();
    await expect(page).toHaveURL(/tab=chat$/);
    await expect(page.locator("[data-group-header='compact']")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(LONG_NAME);
    await expect(page.getByText(/Giới thiệu rất dài/)).toHaveCount(0);
    const field = page.getByRole("textbox", { name: "Tin nhắn" });
    await expect(field).toBeVisible();
    // Chưa cuộn gì mà ô soạn đã nằm trên thanh dưới.
    const reachable = await field.evaluate(element => {
      const box = element.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return window.scrollY === 0 && Boolean(hit && element.contains(hit));
    });
    expect(reachable).toBe(true);
  });

  test("ô viết bài ghi rõ ai xem được trước khi đăng", async ({ page, context }) => {
    await fixture(context);
    await page.goto("/community/g/5");
    await page.getByRole("textbox", { name: "Viết bài mới" }).click();
    await expect(page.getByText(`Đăng vào nhóm ${LONG_NAME}. Ai cũng đọc được.`)).toBeVisible();
  });

  test("bỏ lưu một bài thì focus sang bài kế bên", async ({ page, context }) => {
    await fixture(context);
    await page.goto("/community/saved");
    await expect(page.getByRole("article")).toHaveCount(3);
    await page.getByRole("button", { name: "Tuỳ chọn cho bài của Người viết 1", exact: true }).press("Enter");
    await page.getByRole("menuitem", { name: "Bỏ lưu" }).press("Enter");
    await expect(page.getByRole("article")).toHaveCount(2);
    await expect.poll(() => page.evaluate(() => document.activeElement?.closest("[data-feed-post]")?.getAttribute("data-feed-post"))).toBe("2");
  });

  test("thảo luận giải WCA: chưa kiểm tra được thì thử lại được, có xác nhận mới viết", async ({ page, context }) => {
    const state = await fixture(context, { competition: "error" });
    await page.goto("/community/tag/wca_c__test2027");
    await expect(page.getByRole("heading", { level: 1, name: "Thảo luận giải WCA" })).toBeVisible();
    await expect(page.getByText(/Chưa kiểm tra được giải này/)).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Viết bài mới" })).toHaveCount(0);
    state.competition = "ok";
    await page.getByRole("main").getByRole("button", { name: "Thử lại" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Thảo luận cộng đồng: Test2027" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Viết bài mới" })).toBeVisible();
  });
});

for (const size of [{ width: 280, height: 653 }, { width: 320, height: 568 }, { width: 390, height: 844 }, { width: 568, height: 320 }]) {
  for (const zoom of size.width === 280 ? ["100%"] : ["100%", "200%"]) {
    test(`mọi lệnh dưới bài nằm trong thẻ và chạm được, ${size.width}×${size.height}, chữ ${zoom}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, locale: "vi-VN", baseURL: "http://127.0.0.1:3000" });
      await fixture(context);
      const page = await context.newPage();
      await page.goto("/community/explore");
      const first = page.getByRole("article").first();
      await expect(first).toBeVisible();
      await page.evaluate(value => { document.documentElement.style.fontSize = value; }, zoom);
      const actions = first.locator("[data-post-actions]").getByRole("button");
      // Thích, chọn cảm xúc, bình luận, đăng lại, gửi qua tin nhắn, danh sách người thả cảm xúc.
      await expect(actions).toHaveCount(6);
      for (let at = 0; at < 6; at += 1) expect(await usable(actions.nth(at)), `nút ${at + 1}`).toEqual({ hit: true, inside: true });
      await context.close();
    });
  }
}

for (const device of [{ width: 390, height: 844, touch: true }, { width: 1440, height: 900, touch: false }]) {
  test(`mở hồ sơ từ Khám phá rồi quay lại vẫn ở chỗ đang đọc, ${device.width}×${device.height}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: device.width, height: device.height }, hasTouch: device.touch, isMobile: device.touch, locale: "vi-VN", baseURL: "http://127.0.0.1:3000" });
    await fixture(context);
    const page = await context.newPage();
    await page.goto("/community/explore");
    const target = page.getByRole("link", { name: "Người viết 9", exact: true });
    await target.scrollIntoViewIfNeeded();
    // Chỗ cuộn thật: khung riêng trên máy tính, cả trang trên điện thoại.
    const scrolled = () => page.evaluate(() => Math.round(Math.max(window.scrollY, document.querySelector("[data-page-scroll]")!.scrollTop)));
    await expect.poll(scrolled).toBeGreaterThan(300);
    const before = await scrolled();
    await target.click();
    await expect(page).toHaveURL(/\/community\/u\/909$/);
    await expect(page.getByText("Không tìm thấy người này")).toBeVisible();
    await page.goBack();
    await expect(target).toBeVisible();
    await expect.poll(async () => Math.abs((await scrolled()) - before), { message: `chỗ cuộn trước đó ${before}` }).toBeLessThanOrEqual(8);
    await context.close();
  });
}
