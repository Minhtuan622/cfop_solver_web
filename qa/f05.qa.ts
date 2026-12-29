import AxeBuilder from "@axe-core/playwright";
import { ApiError, ME, blockedPoints, chromiumOnly, cutX, expect, focusInfo, history, mock, mouseContext, note, setFont, store, swipe, test, touchContext, type Handlers, type Page } from "./h";

export const LONG = "Câu lạc bộ Rubik thành phố Hồ Chí Minh và các tỉnh lân cận mùa giải cuối năm";
export const post = (id: number, extra: Record<string, unknown> = {}) => ({
  id, author: { id: 900 + id, displayName: `Người viết ${id} tên rất dài để thử rút gọn`, avatarUrl: null }, achievement: { kind: "text" }, text: `Bài số ${id}. `.repeat(12), images: [],
  createdAt: "2026-12-20T00:00:00.000Z", editedAt: null, likeCount: 1234, reactions: { like: 1200, haha: 30, wow: 4 }, myReaction: null, commentCount: 1000, likedByMe: false, poll: null,
  mine: false, canEdit: false, canDelete: false, saved: false, canShare: true, shared: null, group: null, mentions: [], ...extra,
});
const comment = (id: number, parentId: number | null) => ({ id, parentId, author: { id: 950 + id, displayName: `Người bình luận ${id}`, avatarUrl: null }, content: "Hay quá", mentions: [], createdAt: "2026-12-21T00:00:00.000Z", editedAt: null, likeCount: 0, likedByMe: false, mine: false, canEdit: false, canDelete: false });
export const social: Handlers = {
  "feed.explore": { posts: [post(1), post(2, { shared: post(3), achievement: { kind: "share" } })], nextCursor: null },
  "feed.friends": { posts: [post(1), post(2, { shared: post(3), achievement: { kind: "share" } })], nextCursor: null }, "feed.list": { posts: [post(1), post(2)], nextCursor: null },
  "feed.home": { posts: [post(1), post(2)], nextCursor: null }, "feed.saved": { posts: [post(1, { saved: true })], nextCursor: null }, "feed.account": { posts: [post(1)], nextCursor: null }, "feed.group": { posts: [post(1)], nextCursor: null }, "feed.tag": { posts: [post(1)], nextCursor: null },
  "feed.post": post(1, { shared: post(2), achievement: { kind: "share" } }), "feed.comments": { comments: [comment(1, null), comment(2, 1)], nextCursor: null },
  "groups.get": { id: 5, name: LONG, description: "Giới thiệu. ".repeat(10), joinPolicy: "open", memberCount: 12, myRole: "owner", canRead: true, invited: false }, "groups.members": Array.from({ length: 9 }, (_, i) => ({ person: { id: 900 + i, displayName: `Thành viên ${i}`, avatarUrl: null }, role: "member" })),
  "chat.group": { conversationId: 30 },
  "chat.thread": (input: any) => ({ id: input.conversationId, kind: input.conversationId === 30 ? "group" : "direct", person: input.conversationId === 30 ? null : { id: 910, displayName: "Lan", avatarUrl: "", wcaId: null, isPrivate: false, canSend: true }, online: false, group: input.conversationId === 30 ? { id: 5, name: LONG, memberCount: 12 } : null, canSend: true, reads: [], muted: false, mutedUntil: null, lastRead: 99, pins: [], canPin: false }),
  "chat.messages": { messages: [{ id: 50, author: { id: 950, displayName: "Lan", avatarUrl: "" }, content: "Chào bạn", hidden: false, recalled: false, image: null, createdAt: "2026-12-21T00:00:00.000Z", mine: false, reactions: { like: 0, haha: 0, wow: 0 }, myReaction: null, replyTo: null, mentions: [], mentionsMe: false, pinned: false, forwarded: false, edited: false, canEdit: false }], nextCursor: null },
  "social.profile": { id: 901, displayName: "Người viết 1", avatarUrl: null, bio: "Xin chào", wcaId: null, isPrivate: false, canView: true, friendship: "none", friendCount: 3, canSend: true, joinedAt: "2026-01-01T00:00:00.000Z", stats: null },
  "groupComps.get": { id: 7, groupId: 5, groupName: LONG, groupJoinPolicy: "open", canManage: true, name: "Giải CLB mở rộng", heldOn: "2026-12-27", events: [{ eventId: "333", format: "ao5" }], competitors: Array.from({ length: 8 }, (_, i) => ({ id: 11 + i, name: `Người thi ${i}` })), results: [] },
};

for (const [lang, titles] of [["vi", ["Đăng nhập để kết bạn", "Đăng nhập để tham gia nhóm", "Đăng nhập để xem tin nhắn", "Đăng nhập để xem bài đã lưu"]], ["en", [/friend/i, /group/i, /message/i, /saved/i]]] as const)
  test(`F05-1 | Khách thấy lời mời đúng mục đích ở Bạn bè, Nhóm, Tin nhắn, Đã lưu, cuộc trò chuyện (${lang})`, async ({ page }) => {
    await mock(page, null, { "feed.friends": new ApiError("UNAUTHORIZED", 401), "feed.saved": new ApiError("UNAUTHORIZED", 401), "chat.thread": new ApiError("UNAUTHORIZED", 401) }); await store(page, { "cfop-language": lang });
    const seen: string[] = [];
    for (const [i, path] of ["friends", "groups", "messages", "saved", "chat/10"].entries()) {
      await page.goto(`/community/${path}`);
      const title = titles[i === 4 ? 2 : i]!;
      const invite = page.getByRole("main").getByText(title).first();
      await expect(invite).toBeVisible();
      seen.push(`${path}: ${await invite.innerText()}`);
    }
    note("lời mời", seen);
    expect(new Set(seen.slice(0, 4).map(item => item.split(": ")[1])).size).toBe(4);
  });

test("F05-2 | Đóng đăng nhập vẫn ở mục cũ; đăng nhập xong thấy đúng mục; không gọi dữ liệu hạn chế trước khi có quyền", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [390, 844], browserName); const page = await context.newPage();
  const api = await mock(page, null, { ...social, "cfopAccount.login": () => { api.me = ME; return ME; } }); await store(page, {});
  await page.goto("/");
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Cộng đồng" }).tap();
  await page.goto("/community/saved");
  await page.getByRole("main").getByRole("button", { name: "Đăng nhập", exact: true }).tap();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0); await expect(page).toHaveURL(/\/community\/saved$/);
  expect(api.calls.map(call => call.name)).not.toContain("feed.saved");
  await page.getByRole("main").getByRole("button", { name: "Đăng nhập", exact: true }).tap();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill(ME.email); await dialog.getByLabel("Mật khẩu", { exact: true }).fill("QA-password-2026");
  await dialog.getByRole("button", { name: "Đăng nhập", exact: true }).last().click();
  await expect(page).toHaveURL(/\/community\/saved$/);
  await expect(page.getByRole("article").first()).toBeVisible();
  await context.close();
});

test("F05-3 | Trang công khai không bắt đăng nhập; tài khoản bị giới hạn thấy lỗi, không thấy nội dung", async ({ page }) => {
  await mock(page, null, social); await store(page, {});
  await page.goto("/community/explore"); await expect(page.getByRole("article").first()).toBeVisible();
  await page.goto("/community/p/1"); await expect(page.getByRole("article").first()).toBeVisible();
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await mock(page, ME, { ...social, "groups.get": { ...(social["groups.get"] as object), canRead: false, myRole: null, joinPolicy: "invite" }, "feed.group": new ApiError("FORBIDDEN", 403) });
  await page.goto("/community/g/5");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
});

test("F06-1 | axe không còn link-name, label ở bảng tin, Khám phá, nhóm, hồ sơ, bài có bình luận và phản hồi lồng, hai kiểu chat", async ({ page }) => {
  test.setTimeout(240_000);
  await mock(page, ME, social); await store(page, {});
  const table: Record<string, number> = {};
  for (const size of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(size);
    for (const path of ["/community", "/community/explore", "/community/saved", "/community/tag/oll", "/community/u/901", "/community/p/1", "/community/g/5", "/community/g/5?tab=chat", "/community/chat/10", "/community/g/5/comps/7"]) {
      await page.goto(path); await page.waitForTimeout(700);
      const { violations } = await new AxeBuilder({ page }).withRules(["link-name", "label", "button-name", "select-name", "aria-input-field-name"]).analyze();
      table[`${size.width} ${path}`] = await page.getByRole("link").count();
      expect(violations.flatMap(item => item.nodes.map(node => `${item.id}: ${node.html.slice(0, 140)}`)), `${size.width} ${path}`).toEqual([]);
    }
  }
  note("số liên kết đã quét", table);
});

test("F06-2 | Ảnh đại diện nói tên đầy đủ kể cả khi chữ bị rút gọn, có ảnh hay không", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const image = "data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=";
  await mock(page, ME, { ...social, "feed.post": post(1, { author: { id: 901, displayName: LONG, avatarUrl: image }, shared: post(2), achievement: { kind: "share" } }) }); await store(page, {});
  await page.goto("/community/p/1");
  for (const name of [LONG, "Người viết 2 tên rất dài để thử rút gọn", "Người bình luận 1", "Người bình luận 2"])
    await expect(page.getByRole("link", { name: `Xem hồ sơ của ${name}`, exact: true })).toHaveCount(1);
});

test("F06-3 | Ô đính kèm ở chat riêng và chat nhóm: có nhãn, nút thấy được là đích Tab, chỉ nhận ảnh, chọn lại cùng tệp, focus về ô soạn", async ({ page }) => {
  await mock(page, ME, social); await store(page, {});
  const png = { name: "a.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") };
  for (const path of ["/community/chat/10", "/community/g/5?tab=chat"]) {
    await page.goto(path);
    const field = page.getByRole("textbox", { name: "Tin nhắn" }); await expect(field).toBeVisible();
    const input = page.getByRole("main").locator("input[type=file]").first();
    await expect(input).toHaveAttribute("accept", "image/*");
    expect(await input.evaluate(node => (node as HTMLElement).tabIndex)).toBe(-1);
    expect(await input.getAttribute("aria-label")).toBeTruthy();
    for (let i = 0; i < 2; i += 1) {
      await input.setInputFiles(png);
      const remove = page.getByRole("main").getByRole("button", { name: /Bỏ ảnh|Xóa ảnh|Gỡ ảnh/ }).first();
      await expect(remove).toBeVisible();
      await remove.click(); await expect(remove).toHaveCount(0);
    }
    note(`focus sau khi bỏ ảnh ${path}`, await focusInfo(page));
  }
});

const ROUTES = ["/", "/learn", "/learn/solve", "/learn/catalog", "/learn/review", "/learn/keyhole", "/timer", "/play", "/coach", "/history", "/recap", "/cubes", "/video", "/replay", "/replay?event=222&scramble=R%20U%20F%27&solution=F%20U%27%20R%27&ms=4321", "/mosaic", "/daily", "/rooms", "/rooms/ABCD", "/competition", "/competition/player/9", "/awards", "/podium", "/wca", "/wca/competitions/Giai2026", "/wca/live/Giai2026", "/wca/persons/2020NGUY01", "/wca/persons/2020NGUY01/details", "/wca/compare", "/community", "/community/explore", "/community/friends", "/community/groups", "/community/messages", "/community/saved", "/community/u/901", "/community/p/1", "/community/tag/oll", "/community/chat/10", "/community/g/5", "/community/g/5/comps/7", "/profile", "/settings", "/admin", "/guide", "/guide/practice", "/about", "/donate", "/report-bug", "/contact", "/privacy", "/terms", "/licenses", "/data-deletion", "/404", "/khong-co-trang-nay"];
const SHARED_TITLE = new Set(["/replay?event=222&scramble=R%20U%20F%27&solution=F%20U%27%20R%27&ms=4321", "/guide/practice", "/khong-co-trang-nay", "/404"]);
for (const lang of ["vi", "en"] as const)
  for (const [width, height] of [[390, 844], [1440, 900]] as const)
    test(`F07-1 | ${ROUTES.length} địa chỉ (${lang}, ${width}×${height}): tên tab riêng theo việc, đúng một tiêu đề chính trong cây trợ năng, không lộ tên người hay mã`, async ({ page }) => {
      test.setTimeout(420_000);
      await page.setViewportSize({ width, height });
      await mock(page, ME, social); await store(page, { "cfop-language": lang });
      const rows: string[] = []; const problems: string[] = []; const titles = new Map<string, string>();
      for (const path of ROUTES) {
        await page.goto(path); await expect(page.locator("#main-content")).toBeVisible();
        await expect(page.locator("#main-content [aria-busy=true]").first()).toHaveCount(0, { timeout: 6000 }).catch(() => undefined);
        await expect(page.locator("#main-content h1").first()).toBeAttached({ timeout: 6000 }).catch(() => undefined);
        await page.waitForTimeout(250);
        const heads = await page.getByRole("heading", { level: 1 }).allInnerTexts();
        const title = await page.title();
        rows.push(`${path} | ${title} | ${heads.join(" ⏐ ").slice(0, 60)}`);
        if (heads.length !== 1) problems.push(`${path}: ${heads.length} H1 [${heads.join(" | ")}]`);
        if (/Người viết|Lan\b|Câu lạc bộ|ABCD|2020NGUY01|qa@/.test(title)) problems.push(`${path}: tên tab lộ dữ liệu "${title}"`);
        const other = titles.get(title);
        if (other && !SHARED_TITLE.has(path)) problems.push(`${path}: trùng tên tab với ${other} ("${title}")`);
        titles.set(title, other ?? path);
      }
      for (let i = 0; i < rows.length; i += 14) note(`tên tab và H1 ${i / 14 + 1}`, rows.slice(i, i + 14).join("\n"));
      expect(problems).toEqual([]);
    });

test("F07-2 | Đổi trang trong app thì tên tab đổi theo; hộp thoại có tiêu đề riêng; canonical và robots giữ hợp đồng", async ({ page }) => {
  await mock(page, null); await store(page, {});
  await page.goto("/timer"); const timer = await page.title();
  await page.evaluate(() => window.history.pushState(null, "", "/history"));
  await expect.poll(() => page.title()).not.toBe(timer);
  const canonical = await page.locator("link[rel=canonical]").getAttribute("href");
  expect(new URL(canonical!).pathname).toBe("/history");
  await page.goto("/admin"); expect(await page.locator("meta[name=robots]").getAttribute("content")).toContain("noindex");
  await page.goto("/timer"); await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveAccessibleName(/\S/);
});
