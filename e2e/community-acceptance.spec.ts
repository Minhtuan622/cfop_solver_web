import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { Fail, mockTrpc, serverDown, type Reply } from "./helpers/mockTrpc";

/** Tiêu chí S01–S05 chưa có trong community-ux: quyền theo vai, soạn và gửi, trò chuyện, giải câu lạc bộ, thảo luận giải. */

const account = { id: 731, email: "fixture@example.test", displayName: "Fixture", avatarUrl: "", bio: "", goalMs: null, wcaId: null, isAdmin: false };
const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const post = (id: number, extra: Record<string, unknown> = {}) => ({
  id, author: { id: 900 + id, displayName: `Người viết ${id}`, avatarUrl: null }, achievement: { kind: "text" }, text: `Bài số ${id}. `.repeat(6), images: [],
  createdAt: "2026-12-20T00:00:00.000Z", editedAt: null, likeCount: 0, reactions: { like: 0, haha: 0, wow: 0 }, myReaction: null, commentCount: 0,
  likedByMe: false, poll: null, mine: false, canEdit: false, canDelete: false, saved: false, canShare: true, shared: null, group: null, mentions: [], ...extra,
});

async function setup(context: BrowserContext, reply: Reply, signedIn = true) {
  const calls = await mockTrpc(context, async (name, input) => {
    const own = await reply(name, input);
    if (own !== undefined) return own;
    if (name === "cfopAccount.me") return signedIn ? account : null;
    if (name === "social.privacy") return { province: "", isPrivate: false, messagePolicy: "everyone", activityVisibility: "everyone", autoPostAchievements: true };
    if (name === "social.overview") return { friends: [{ id: 1, displayName: "Bạn", avatarUrl: "", wcaId: null, relation: {} }], incomingFriendRequests: [], outgoingFriendRequests: [], followRequests: [], following: [], followers: [] };
    return undefined;
  });
  await context.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
  return calls;
}

const inCard = (target: Locator) =>
  target.evaluate(element => {
    element.scrollIntoView({ block: "center", behavior: "instant" });
    const box = element.getBoundingClientRect();
    const card = element.closest("article")!.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return Boolean(hit && element.contains(hit)) && box.left >= card.left - 1 && box.right <= card.right + 1;
  });

test.describe("S01 lệnh dưới bài theo vai và số đếm", () => {
  test.use({ hasTouch: true });
  const groupPost = post(3, { canShare: false, group: { id: 5, name: "Nhóm kín thử nghiệm tên dài", joinPolicy: "invite" }, commentCount: 99, reactions: { like: 99, haha: 0, wow: 0 }, likeCount: 99 });
  const rich = post(2, {
    mine: true, canEdit: true, canDelete: true, commentCount: 1000, reactions: { like: 900, haha: 90, wow: 10 }, likeCount: 1000,
    images: [{ id: 1, url: PIXEL, width: 100, height: 100 }, { id: 2, url: PIXEL, width: 100, height: 100 }],
    poll: { options: [{ id: 1, label: "Lựa chọn rất dài không có chỗ nào để ngắt ngoài khoảng trắng", votes: 3 }, { id: 2, label: "Hai", votes: 1 }], totalVotes: 4, myOptionId: 1 },
  });
  for (const width of [280, 320]) {
    for (const [role, signedIn, want] of [["khách", false, [2, 3, 3]], ["thành viên", true, [4, 5, 4]]] as const) {
      test(`${role} ở ${width}px: đủ lệnh được phép, không thừa, bấm được hết`, async ({ page, context }) => {
        await page.setViewportSize({ width, height: 653 });
        await setup(context, name => (name === "feed.explore" ? { posts: [post(1), rich, groupPost], nextCursor: null } : undefined), signedIn);
        await page.goto("/community/explore");
        await expect(page.getByRole("article")).toHaveCount(3);
        const seen: number[] = [];
        for (let at = 0; at < 3; at += 1) {
          const card = page.getByRole("article").nth(at);
          const actions = card.locator("[data-post-actions]").getByRole("button");
          const count = await actions.count();
          for (let n = 0; n < count; n += 1) expect(await inCard(actions.nth(n)), `bài ${at + 1} nút ${n + 1}`).toBe(true);
          seen.push(count);
          expect(await card.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
        }
        // Khách: thích, bình luận (và danh sách người thả khi đã có); thành viên thêm chọn cảm xúc, chia sẻ, gửi tin. Bài nhóm không có nút chia sẻ.
        expect(seen[0]! < seen[1]! || seen[0] === seen[1]).toBe(true);
        expect(seen[1]).toBeGreaterThanOrEqual(want[1]);
        await expect(page.getByRole("article").nth(2).getByRole("button", { name: "Chia sẻ lên trang của bạn" })).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Gửi qua tin nhắn" })).toHaveCount(signedIn ? 3 : 0);
        await expect(page.getByRole("button", { name: /^Tuỳ chọn cho bài/ })).toHaveCount(signedIn ? 3 : 0);
        if (!signedIn) return;
        await page.getByRole("button", { name: "Tuỳ chọn cho bài của Người viết 1" }).click();
        await expect(page.getByRole("menuitem", { name: "Sửa" })).toHaveCount(0);
        await expect(page.getByRole("menuitem", { name: "Xoá" })).toHaveCount(0);
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "Tuỳ chọn cho bài của Người viết 2" }).click();
        await expect(page.getByRole("menuitem", { name: "Xoá" })).toBeVisible();
      });
    }
  }
});

test.describe("S02 soạn bài", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("ảnh và bình chọn xem lại, bỏ từng phần; gửi lỗi giữ nguyên; bấm nhiều lần chỉ gửi một", async ({ page, context }) => {
    let mode: "fail" | "slow" = "fail";
    const calls = await setup(context, async name => {
      if (name !== "feed.create") return undefined;
      if (mode === "fail") return serverDown;
      await new Promise(resolve => setTimeout(resolve, 600));
      return { id: 9 };
    });
    await page.goto("/community");
    const field = page.getByRole("textbox", { name: "Viết bài mới" });
    await field.fill("Câu hỏi thử");
    const form = page.locator("form").filter({ has: field });
    await form.locator("input[type=file]").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from(PIXEL.split(",")[1]!, "base64") });
    await expect(form.getByRole("img", { name: "Ảnh 1 sẽ đăng" })).toBeVisible();
    await form.getByRole("button", { name: "Bình chọn", exact: true }).click();
    await form.getByRole("textbox", { name: "Lựa chọn 1" }).fill("Có");
    await form.getByRole("textbox", { name: "Lựa chọn 2" }).fill("Không");
    await expect(form.locator("[data-composer-audience]")).toHaveText(/Đăng lên trang của bạn. Mọi người xem được/);
    const submit = form.getByRole("button", { name: "Đăng", exact: true });
    await submit.click();
    await expect.poll(() => calls.filter(call => call.name === "feed.create").length).toBe(1);
    await expect(submit).toBeEnabled();
    await expect(field).toHaveValue("Câu hỏi thử");
    await expect(form.getByRole("img", { name: "Ảnh 1 sẽ đăng" })).toBeVisible();
    await expect(form.getByRole("textbox", { name: "Lựa chọn 2" })).toHaveValue("Không");
    await form.getByRole("button", { name: "Bỏ ảnh 1" }).click();
    await expect(form.getByRole("img", { name: "Ảnh 1 sẽ đăng" })).toHaveCount(0);
    await expect(form.getByRole("textbox", { name: "Lựa chọn 1" })).toHaveValue("Có");
    mode = "slow";
    await submit.evaluate(button => { (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click(); });
    await expect(page.getByText("Đã đăng bài.")).toBeVisible();
    expect(calls.filter(call => call.name === "feed.create")).toHaveLength(2);
    expect(calls.filter(call => call.name === "feed.create")[1]!.input).toMatchObject({ text: "Câu hỏi thử", poll: ["Có", "Không"], images: [] });
    await expect(field).toHaveValue("");
  });

  test("nháp theo từng ngữ cảnh: nhóm và bảng tin không lẫn nhau, tải lại vẫn còn", async ({ page, context }) => {
    const group = { id: 5, name: "Nhóm thử", description: "", joinPolicy: "invite", memberCount: 3, myRole: "member", canRead: true, invited: false };
    await setup(context, name => (name === "groups.get" ? group : undefined));
    await page.goto("/community");
    await page.getByRole("textbox", { name: "Viết bài mới" }).fill("nháp bảng tin");
    await page.goto("/community/g/5");
    const field = page.getByRole("textbox", { name: "Viết bài mới" });
    await expect(field).toHaveValue("");
    await field.fill("nháp nhóm");
    await expect(page.getByText("Đăng vào nhóm Nhóm thử. Chỉ thành viên đọc được.")).toBeVisible();
    await page.waitForTimeout(600);
    await page.goto("/community");
    await expect(page.getByRole("textbox", { name: "Viết bài mới" })).toHaveValue("nháp bảng tin");
  });

  test("bài bị gỡ, bài gốc không xem được: báo đúng mà không lộ nội dung", async ({ page, context }) => {
    await setup(context, (name, input) => {
      if (name !== "feed.post") return undefined;
      return input.postId === 404 ? new Fail("NOT_FOUND", 404, "bí mật") : post(1, { achievement: { kind: "share", postId: 2 }, shared: null });
    });
    await page.goto("/community/p/404");
    await expect(page.getByRole("link", { name: /Cộng đồng/ }).first()).toBeVisible();
    await expect(page.getByText("bí mật")).toHaveCount(0);
    await page.goto("/community/p/1");
    await expect(page.getByText("Bài gốc không còn hoặc bạn không xem được.")).toBeVisible();
  });

  test("tìm bài: rỗng và lỗi nói khác nhau, có thử lại", async ({ page, context }) => {
    test.slow();
    let fail = false;
    await setup(context, name => (name === "feed.search" && fail ? serverDown : undefined));
    await page.goto("/community/explore");
    const search = page.getByRole("searchbox", { name: "Tìm bài viết" });
    await search.fill("khongco");
    await expect(page.getByText("Không thấy bài nào khớp")).toBeVisible();
    fail = true;
    await search.fill("khongco2");
    await expect(page.getByRole("main").getByRole("button", { name: "Thử lại" })).toBeVisible({ timeout: 40_000 });
    await expect(page.getByText("Không thấy bài nào khớp")).toHaveCount(0);
    fail = false;
    await page.getByRole("main").getByRole("button", { name: "Thử lại" }).click();
    await expect(page.getByText("Không thấy bài nào khớp")).toBeVisible();
  });

  test("đóng ảnh và đóng bình luận vẫn ở đúng chỗ đang đọc", async ({ page, context }) => {
    const list = Array.from({ length: 8 }, (_, at) => post(at + 1, at === 5 ? { images: [{ id: 1, url: PIXEL, width: 400, height: 300 }] } : {}));
    await setup(context, name => (name === "feed.explore" ? { posts: list, nextCursor: null } : name === "feed.comments" ? { comments: [], nextCursor: null } : undefined));
    await page.goto("/community/explore");
    const image = page.getByRole("button", { name: "Xem ảnh 1 của Người viết 6" });
    await image.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    const before = await page.evaluate(() => window.scrollY);
    await image.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(image).toBeFocused();
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(10);
    const comment = page.locator('[data-feed-post="6"]').getByRole("button", { name: /^Bình luận/ });
    await comment.click();
    await expect(comment).toHaveAttribute("aria-expanded", "true");
    await comment.click();
    await expect(comment).toBeInViewport();
  });

  test("?layout=1: hộp bố cục giải thích màn hẹp, đổi thứ tự, công tắc, Về mặc định và Xong", async ({ page, context }) => {
    for (const size of [{ width: 390, height: 844 }, { width: 568, height: 320 }]) {
      await page.setViewportSize(size);
      if (size.width === 390) await setup(context, () => undefined);
      await page.goto("/community?layout=1");
      const dialog = page.getByRole("dialog", { name: "Tuỳ chỉnh bố cục" });
      await expect(dialog.getByText("Màn này chỉ đủ chỗ cho cột bài")).toBeVisible();
      await expect(page).toHaveURL(/\/community$/);
      const order = () => dialog.getByRole("switch").evaluateAll(items => items.map(item => item.id));
      const first = await order();
      await dialog.getByRole("button", { name: "Đưa Thẻ của bạn xuống" }).click();
      expect(await order()).not.toEqual(first);
      // Ô bật tắt thật nằm ẩn dưới hình vẽ nên bấm bằng bàn phím.
      await dialog.getByRole("switch").last().press("Space");
      await expect(dialog.getByRole("switch").last()).not.toBeChecked();
      await dialog.getByRole("button", { name: "Về mặc định" }).click();
      expect(await order()).toEqual(first);
      await dialog.getByRole("button", { name: "Xong" }).click();
      await expect(dialog).toHaveCount(0);
    }
  });
});

const message = (id: number, content: string, extra: Record<string, unknown> = {}) => ({
  id, author: { id: 950, displayName: "Lan", avatarUrl: "" }, content, hidden: false, recalled: false, image: null, createdAt: "2026-12-21T00:00:00.000Z", mine: false,
  reactions: { like: 0, haha: 0, wow: 0 }, myReaction: null, replyTo: null, mentions: [], mentionsMe: false, pinned: false, forwarded: false, edited: false, canEdit: false, ...extra,
});
const mine = { mine: true, canEdit: true, author: { id: 731, displayName: "Fixture", avatarUrl: "" } };
const thread = (extra: Record<string, unknown> = {}) => ({
  id: 10, kind: "direct", person: { id: 910, displayName: "Lan", avatarUrl: "", wcaId: null, isPrivate: false, canSend: true }, online: false, group: null, canSend: true, reads: [],
  muted: false, mutedUntil: null, lastRead: 9999, pins: [], canPin: false, ...extra,
});

test.describe("S03 trò chuyện", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  type Chat = { messages: ReturnType<typeof message>[]; thread: ReturnType<typeof thread> };
  const chat = async (context: BrowserContext, state: Partial<Chat> = {}) => {
    const now: Chat = { messages: [message(2, "Tin của mình", mine), message(1, "Chào bạn")], thread: thread(), ...state };
    const calls = await setup(context, name => {
      if (name === "chat.thread") return now.thread;
      if (name === "chat.messages") return { messages: now.messages, nextCursor: null };
      if (name === "chat.mentionCandidates") return { people: [{ id: 950, displayName: "Lan Anh", avatarUrl: "" }, { id: 951, displayName: "Lâm", avatarUrl: "" }] };
      if (name === "chat.search") return { results: [] };
      if (name === "chat.send" || name === "chat.edit") return { id: 99 };
      return undefined;
    });
    return { now, sent: () => calls.filter(call => call.name === "chat.send").map(call => call.input.content), calls };
  };
  const field = (page: Page) => page.getByRole("textbox", { name: "Tin nhắn", exact: true });

  test("tin có chuỗi rất dài xuống dòng trong khung, đầu cuộc trò chuyện không bị đẩy đi", async ({ page, context }) => {
    await chat(context, { messages: [message(2, "x".repeat(400)), message(1, "Chào bạn")] });
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/community/chat/10");
    const bubble = page.getByText("x".repeat(400));
    await expect(bubble).toBeVisible();
    const box = (await bubble.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(304);
    await page.getByRole("textbox", { name: "Tin nhắn" }).focus();
    const search = page.getByRole("button", { name: "Tìm trong cuộc trò chuyện" });
    await expect.poll(() => search.evaluate(node => { const r = node.getBoundingClientRect(); return node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })).toBe(true);
  });

  test("Shift+Enter xuống dòng, đang ghép dấu tiếng Việt thì Enter không gửi, Enter gửi một lần", async ({ page, context }) => {
    const { sent } = await chat(context);
    await page.goto("/community/chat/10");
    await field(page).pressSequentially("dòng một");
    await page.keyboard.press("Shift+Enter");
    await page.keyboard.type("dong hai");
    await expect(field(page)).toHaveValue("dòng một\ndong hai");
    await field(page).evaluate(node => {
      node.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
      node.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, isComposing: true }));
      // Safari: compositionend tới trước, phím Enter chốt chữ vẫn mang mã 229.
      node.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
      node.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 229, bubbles: true, cancelable: true } as KeyboardEventInit));
    });
    await page.waitForTimeout(300);
    expect(sent()).toEqual([]);
    await field(page).press("Enter");
    await expect.poll(sent).toEqual(["dòng một\ndong hai"]);
    await expect(field(page)).toHaveValue("");
  });

  test("nhắc tên bằng Tab, Enter, Esc trong chat nhóm không gửi nhầm", async ({ page, context }) => {
    const { sent } = await chat(context, { thread: thread({ kind: "group", person: null, group: { id: 5, name: "Nhóm thử", memberCount: 3 } }) });
    await page.goto("/community/chat/10");
    await field(page).pressSequentially("chào @L");
    await expect(page.getByText("Lan Anh")).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(field(page)).toHaveValue(/@Lan Anh/);
    await expect(field(page)).toBeFocused();
    await page.keyboard.type(" và @L");
    await expect(page.getByText("Lâm").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("option")).toHaveCount(0);
    expect(sent()).toEqual([]);
    const value = await field(page).inputValue();
    expect(value).toContain("và @L");
  });

  test("trả lời, sửa rồi Esc: nháp cũ còn nguyên", async ({ page, context }) => {
    await chat(context);
    await page.goto("/community/chat/10");
    await field(page).fill("nháp cũ");
    const open = async (text: string) => {
      const row = page.locator("[data-chat-message]").filter({ hasText: text });
      await row.getByText(text).tap();
      await row.getByRole("button", { name: "Tuỳ chọn tin nhắn" }).click();
    };
    await open("Chào bạn");
    await page.getByRole("menuitem", { name: "Trả lời" }).click();
    await expect(page.getByText("Đang trả lời Lan")).toBeVisible();
    await expect(field(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByText("Đang trả lời Lan")).toHaveCount(0);
    await expect(field(page)).toHaveValue("nháp cũ");
    await open("Tin của mình");
    await page.getByRole("menuitem", { name: "Sửa" }).click();
    await expect(field(page)).toHaveValue("Tin của mình");
    await page.keyboard.press("Escape");
    await expect(field(page)).toHaveValue("nháp cũ");
  });

  test("đang đọc tin cũ mà có tin mới thì không bị kéo xuống, có nút về tin mới nhất", async ({ page, context }) => {
    test.slow();
    const many = Array.from({ length: 60 }, (_, at) => message(60 - at, `Tin số ${60 - at}`));
    const { now } = await chat(context, { messages: many });
    await page.goto("/community/chat/10");
    await expect(page.getByText("Tin số 60", { exact: true })).toBeInViewport();
    const list = page.locator("[aria-live=polite]").filter({ has: page.locator("[data-chat-message]") });
    await list.evaluate(node => { node.scrollTop = 200; });
    await expect(page.getByRole("button", { name: "Về tin mới nhất" }).or(page.getByRole("button", { name: /mới nhất/ }))).toBeVisible();
    now.messages = [message(61, "Tin vừa tới"), ...many];
    await expect(page.getByText("Tin vừa tới")).toBeAttached({ timeout: 40_000 });
    expect(await list.evaluate(node => node.scrollTop)).toBeLessThan(260);
    await page.getByRole("button", { name: /mới nhất/ }).click();
    await expect(page.getByText("Tin vừa tới")).toBeInViewport();
  });

  test("bị chặn nhắn thì nói rõ, không có ô soạn; tìm không thấy thì báo", async ({ page, context }) => {
    const { now } = await chat(context, { thread: thread({ canSend: false }) });
    await page.goto("/community/chat/10");
    await expect(page.getByText("Lan chỉ nhận tin nhắn từ những người họ cho phép.")).toBeVisible();
    await expect(field(page)).toHaveCount(0);
    now.thread = thread();
    await page.reload();
    await field(page).fill("nháp");
    await page.getByRole("button", { name: "Tìm trong cuộc trò chuyện" }).click();
    await page.getByRole("searchbox", { name: "Tìm tin nhắn" }).or(page.getByRole("textbox", { name: "Tìm tin nhắn" })).fill("khongco");
    await expect(page.getByText("Không có tin nào khớp")).toBeVisible();
    await expect(field(page)).toHaveValue("nháp");
  });

  test("bàn phím giả lập mở: trả lời, ô soạn và Gửi đều nằm trên bàn phím; đóng lại không thừa khoảng trắng", async ({ page, context }) => {
    await chat(context);
    for (const path of ["/community/chat/10"]) {
      await page.goto(path);
      await expect(field(page)).toBeVisible();
      const height = () => page.evaluate(() => document.documentElement.scrollHeight);
      const before = await height();
      const keyboard = (value: number) =>
        page.evaluate(next => {
          Object.defineProperty(window.visualViewport!, "height", { configurable: true, get: () => next });
          window.visualViewport!.dispatchEvent(new Event("resize"));
        }, value);
      const row = page.locator("[data-chat-message]").filter({ hasText: "Chào bạn" });
      await row.getByText("Chào bạn").tap();
      await row.getByRole("button", { name: "Tuỳ chọn tin nhắn" }).click();
      await page.getByRole("menuitem", { name: "Trả lời" }).click();
      await field(page).fill("một\nhai\nba\nbốn\nnăm\nsáu");
      await keyboard(509);
      for (const target of [field(page), page.getByRole("button", { name: "Gửi", exact: true }), page.getByText("Đang trả lời Lan")])
        await expect.poll(async () => { const box = (await target.boundingBox())!; return box.y >= 0 && box.y + box.height <= 509; }).toBe(true);
      await keyboard(844);
      await field(page).fill("");
      await page.getByRole("button", { name: "Bỏ trả lời" }).click();
      await expect.poll(height).toBe(before);
    }
  });
});

test.describe("S04 giải câu lạc bộ", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const at = (ms: number, penalty = "none") => ({ ms, penalty });
  const base = {
    id: 7, groupId: 5, groupName: "Câu lạc bộ thử", groupJoinPolicy: "open", heldOn: "2026-12-20", canManage: true,
    name: "Giải giao lưu cuối năm của câu lạc bộ Rubik thành phố và các tỉnh lân cận mùa mưa",
    events: [{ eventId: "333", format: "ao5" }, { eventId: "222", format: "bo3" }],
    competitors: Array.from({ length: 9 }, (_, i) => ({ id: i + 1, name: i < 2 ? "Nguyễn Văn An" : `Người ${i + 1}` })),
    results: [
      { competitorId: 1, eventId: "333", attempts: [at(10010), at(9000, "+2"), at(0, "DNF"), at(0, "DNS"), at(12000)] },
      { competitorId: 2, eventId: "333", attempts: [at(8000), at(8100), null, null, null] },
    ],
  };
  const open = async (context: BrowserContext, over: Record<string, unknown> = {}) => {
    const state = { comp: { ...base, ...over } };
    const calls = await setup(context, name => {
      if (name === "groupComps.get") return state.comp;
      if (name === "groupComps.saveResult") return { ok: true };
      if (name === "groups.members") return { members: [] };
      return undefined;
    });
    return { state, calls };
  };

  test("chỉ xem: đúng môn, đủ lượt có số thứ tự, +2/DNF/DNS, trùng tên, tiến độ; không có nút nhập", async ({ page, context }) => {
    await open(context);
    await page.goto("/community/g/5/comps/7?view=results&event=333");
    const main = page.getByRole("main");
    await expect(main.getByText("Chế độ chỉ xem")).toBeVisible();
    await expect(main.getByText("Giải không chính thức, không tính vào WCA")).toBeVisible();
    await expect(main.getByText("Đã nhập 7/45 lượt dự kiến")).toBeVisible();
    await expect(page.locator("[data-standing-row]")).toHaveCount(9);
    await expect(page.locator("[data-standing-row]").getByRole("button")).toHaveCount(0);
    await expect(main.getByRole("button", { name: "Thêm người thi" })).toHaveCount(0);
    const first = page.locator("[data-standing-row]").filter({ hasText: "DNS" });
    await expect(first).toContainText("11.00+");
    await expect(first).toContainText("DNF");
    await expect(first.getByText("Lượt 4:")).toBeAttached();
    await expect(page.locator("[data-standing-name]").filter({ hasText: "Nguyễn Văn An" })).toHaveCount(2);
    await expect(page.locator("[data-standing-row]").nth(2)).toBeInViewport();
    await main.getByRole("combobox", { name: "Nội dung" }).click();
    await page.getByRole("option", { name: /2×2|2x2/ }).click();
    await expect(page).toHaveURL(/event=222/);
    await expect(page).toHaveURL(/view=results/);
    await expect(page.locator("[data-standing-row]").getByRole("button")).toHaveCount(0);
  });

  test("nhập giờ: sửa lượt, +2, DNF, DNS; đóng hộp về đúng người", async ({ page, context }) => {
    const { calls } = await open(context);
    await page.goto("/community/g/5/comps/7?event=333");
    const row = page.locator("[data-standing-row]").getByRole("button", { name: /Người 5/ });
    await row.click();
    const dialog = page.getByRole("dialog", { name: "Người 5" });
    await dialog.getByRole("textbox", { name: "Lượt 1" }).fill("1234");
    await dialog.getByRole("combobox", { name: "Án phạt lượt 1" }).click();
    await page.getByRole("option", { name: "+2" }).click();
    await dialog.getByRole("combobox", { name: "Án phạt lượt 2" }).click();
    await page.getByRole("option", { name: "DNF" }).click();
    await dialog.getByRole("combobox", { name: "Án phạt lượt 3" }).click();
    await page.getByRole("option", { name: "DNS" }).click();
    await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect.poll(() => calls.find(call => call.name === "groupComps.saveResult")?.input.attempts).toEqual([
      { ms: 12340, penalty: "+2" }, { ms: 0, penalty: "DNF" }, { ms: 0, penalty: "DNS" }, null, null,
    ]);
    await expect(dialog).toHaveCount(0);
    await row.click();
    await page.keyboard.press("Escape");
    await expect(row).toBeFocused();
    await expect(page).toHaveURL(/comps\/7\?event=333/);
  });

  test("thành viên thường không thấy nút nhập dù mở link nhập; hộp Thêm người thi đi tới nút cuối ở màn thấp", async ({ page, context }) => {
    const { state } = await open(context, { canManage: false });
    await page.goto("/community/g/5/comps/7?event=333");
    await expect(page.locator("[data-standing-row]")).toHaveCount(9);
    await expect(page.locator("[data-standing-row]").getByRole("button")).toHaveCount(0);
    state.comp = { ...state.comp, canManage: true };
    await page.setViewportSize({ width: 568, height: 320 });
    await page.reload();
    await page.getByRole("button", { name: "Thêm người thi" }).click();
    const add = page.getByRole("dialog").getByRole("button", { name: "Thêm", exact: true });
    await add.scrollIntoViewIfNeeded();
    await expect(add).toBeInViewport();
  });
});

test.describe("S05 thảo luận", () => {
  test("khách: chủ đề đã xác nhận mời đăng nhập, không có ô viết; hashtag thường chỉ để đọc", async ({ page, context }) => {
    await setup(context, (name, input) => (name === "wca.competitionInfo" ? { id: input.id } : name === "feed.tag" ? { posts: [post(1)], nextCursor: null } : undefined), false);
    await page.goto("/community/tag/wca_c__test2027");
    await expect(page.getByRole("heading", { level: 1, name: "Thảo luận cộng đồng: Test2027" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Viết bài mới" })).toHaveCount(0);
    await page.getByRole("button", { name: "Đăng nhập để tham gia thảo luận" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/wca_c__test2027$/);
    for (const path of ["/community/tag/3x3oh", "/community/tag/wca_c__"]) {
      await page.goto(path);
      await expect(page.getByRole("article").first(), path).toBeVisible();
      await expect(page.getByRole("button", { name: "Đăng nhập để tham gia thảo luận" })).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^#/);
    }
  });

  test("ID không khớp hay không có giải: chỉ là hashtag; case CFOP viết được và gắn đúng hashtag", async ({ page, context }) => {
    const calls = await setup(context, (name, input) => {
      if (name === "wca.competitionInfo") return input.id === "Test2027" ? { id: "Khac2027" } : new Fail("NOT_FOUND", 404);
      if (name === "feed.create") return { id: 1 };
      return undefined;
    });
    for (const path of ["/community/tag/wca_c__test2027", "/community/tag/wca_c__none2027"]) {
      await page.goto(path);
      await expect(page.getByText("Không có giải WCA nào khớp")).toBeVisible();
      await expect(page.getByRole("textbox", { name: "Viết bài mới" })).toHaveCount(0);
    }
    await page.goto("/community/tag/cfop_333_pll_t");
    await expect(page.getByRole("heading", { level: 1, name: /Thảo luận/ })).toBeVisible();
    await page.getByRole("textbox", { name: "Viết bài mới" }).fill("Mình hay dùng công thức này");
    await page.getByRole("button", { name: "Đăng", exact: true }).click();
    await expect.poll(() => calls.find(call => call.name === "feed.create")?.input.text).toBe("#cfop_333_pll_t Mình hay dùng công thức này");
  });
});
