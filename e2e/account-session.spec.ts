import { expect, test, type Page } from "@playwright/test";
import { Fail, mockTrpc, serverDown, type Reply } from "./helpers/mockTrpc";

/** A01 tùy chỉnh cột, A02 phiên hết hạn, đổi người dùng, liên kết, đăng xuất; S02 Bạn bè và lời mời đang chờ. Dữ liệu giả. */

const base = {
  id: 901, email: "nguoi-a@example.test", displayName: "Người A", bio: "", avatarUrl: "", goalMs: null, wcaId: null as string | null, isAdmin: false,
  createdAt: "2026-08-27T00:00:00.000Z", lastSignedIn: "2026-08-27T00:00:00.000Z",
};
const expired = new Fail("UNAUTHORIZED", 401, "CFOP_ACCOUNT_REQUIRED");

async function setup(page: Page, reply: Reply = () => undefined, account: typeof base | null = base) {
  const session = { account, over: false };
  const calls = await mockTrpc(page, (name, input) => {
    if (name === "cfopAccount.me") return session.account;
    if (session.over && !/^(cfopAccount\.(me|login|google|facebook|wca\.loginStatus)|feed\.explore)/.test(name)) { session.account = null; return expired; }
    const own = reply(name, input);
    if (own !== undefined) return own;
    if (name === "cfopAccount.logout") { session.account = null; return { success: true }; }
    if (name === "cfopAccount.wca.oauthStatus" || name === "cfopAccount.wca.loginStatus") return { configured: true };
    if (name === "cfopAccount.cloudState.get") return { payload: null, revision: null, updatedAt: null };
    if (name === "cfopAccount.sessions.list") return { sessions: [] };
    if (name === "social.privacy") return { province: "", isPrivate: false, messagePolicy: "everyone", activityVisibility: "everyone", autoPostAchievements: true };
    if (name === "social.overview") return { friends: [], incomingFriendRequests: [], outgoingFriendRequests: [], followRequests: [], following: [], followers: [] };
    return undefined;
  });
  await page.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
  return { session, calls };
}

const solve = (id: string) => ({
  id, durationMs: 12340, scramble: "R U R' U'", session: "Mặc định", createdAt: "2026-12-20T00:00:00.000Z",
  penalty: "none", note: "", tags: [], phaseSplits: [], eventId: "333",
});

test("A01: đổi cách chia cột ở desktop thì thẻ liên kết WCA vẫn đủ chỗ cho chữ", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await setup(page);
  await page.goto("/profile");
  const hint = page.getByText("Liên kết WCA ID", { exact: true });
  await expect(hint).toBeVisible();
  const wordsPerLine = () =>
    hint.locator("xpath=ancestor::div[contains(@class,'@container')][1]").evaluate(card => {
      const text = [...card.querySelectorAll("p")].filter(item => item.getClientRects().length).at(-1)!;
      const range = document.createRange();
      range.selectNodeContents(text);
      const lines = new Set([...range.getClientRects()].map(box => Math.round(box.top))).size;
      return text.textContent!.trim().split(/\s+/).length / lines;
    });
  for (const width of [1024, 1100, 1280, 1366, 1440, 1536, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(wordsPerLine, { message: String(width) }).toBeGreaterThan(1.9);
  }
});

test("A02: phiên hết hạn giữa chừng thì trang mời đăng nhập lại, bài đang viết còn nguyên", async ({ page }) => {
  // Phiên hết đúng lúc gửi bài: nếu cho hết từ trước, một lệnh chạy nền có thể gỡ ô viết trước khi kịp bấm.
  const { session, calls } = await setup(page, name => {
    if (name !== "feed.create") return undefined;
    session.over = true;
    session.account = null;
    return expired;
  });
  await page.goto("/community");
  const field = page.getByRole("textbox", { name: "Viết bài mới" });
  await field.fill("Bài viết dở khi phiên hết hạn");
  await page.locator("form").filter({ has: field }).getByRole("button", { name: "Đăng", exact: true }).click();
  await expect(page.getByText("Bạn cần đăng nhập để thực hiện việc này.").first()).toBeVisible();
  await expect(field).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Đăng nhập/ }).first()).toBeVisible();
  // Đăng nhập lại (giả) thì bài còn đó.
  session.over = false;
  session.account = base;
  await page.reload();
  await expect(field).toHaveValue("Bài viết dở khi phiên hết hạn");
  expect(calls.filter(call => call.name === "feed.create")).toHaveLength(1);
});

test("A02: đổi người dùng trên cùng máy: dữ liệu người trước được cất riêng và lấy lại được", async ({ page }) => {
  const { session } = await setup(page);
  await page.addInitScript(rows => {
    if (localStorage.getItem("cfop-account-owner-v1")) return;
    localStorage.setItem("cfop-account-owner-v1", "901");
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(rows));
  }, [solve("a1"), solve("a2")]);
  // App tự tải lại trang khi đổi người, nên lần đọc trúng lúc đó thì đọc lại.
  const count = () => page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length as number).catch(() => -1);
  const owner = () => page.evaluate(() => localStorage.getItem("cfop-account-owner-v1")).catch(() => null);
  await page.goto("/profile");
  await expect.poll(count).toBe(2);
  session.account = { ...base, id: 902, displayName: "Người B", email: "nguoi-b@example.test" };
  await page.reload();
  await expect.poll(owner).toBe("902");
  await expect.poll(count).toBe(0);
  await expect(page.getByRole("heading", { name: "Người B" }).first()).toBeVisible();
  session.account = base;
  await page.reload();
  await expect.poll(owner).toBe("901");
  await expect.poll(count).toBe(2);
});

test("A02: gỡ liên kết nói rõ hệ quả, hủy bằng Esc không gửi gì, lỗi thì báo, còn một cách thì không gỡ được", async ({ page }) => {
  let rows = [{ provider: "google", email: "a@example.test" }, { provider: "facebook", email: "b@example.test" }];
  let fail = true;
  const { calls } = await setup(page, (name, input) => {
    if (name === "cfopAccount.identities") return rows;
    if (name !== "cfopAccount.unlinkIdentity") return undefined;
    if (fail) return serverDown;
    rows = rows.filter(row => row.provider !== input.provider);
    return { success: true };
  });
  const sent = () => calls.filter(call => call.name === "cfopAccount.unlinkIdentity").length;
  await page.goto("/settings?group=account");
  const button = page.getByRole("button", { name: "Gỡ liên kết Google" });
  await button.click();
  const dialog = page.getByRole("dialog").or(page.getByRole("alertdialog"));
  await expect(dialog.getByText(/không đăng nhập bằng Google được nữa/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(button).toBeFocused();
  expect(sent()).toBe(0);
  await button.click();
  await dialog.getByRole("button", { name: "Gỡ liên kết", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Máy chủ" }).first()).toBeVisible();
  await expect(button).toBeEnabled();
  fail = false;
  await button.click();
  await dialog.getByRole("button", { name: "Gỡ liên kết", exact: true }).click();
  await expect(button).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Gỡ liên kết Facebook" })).toBeDisabled();
  await expect(page.getByText("hãy liên kết thêm một cách đăng nhập khác trước")).toBeVisible();
});

test("A02: đăng xuất nói dữ liệu trên máy còn, và còn thật", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let fail = true;
  await setup(page, name => (name === "cfopAccount.logout" && fail ? serverDown : undefined));
  await page.addInitScript(rows => {
    if (localStorage.getItem("cfop-account-owner-v1")) return;
    localStorage.setItem("cfop-account-owner-v1", "901");
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(rows));
  }, [solve("a1")]);
  await page.goto("/settings?group=account");
  await page.getByRole("button", { name: "Thêm", exact: true }).last().click();
  const signOut = page.getByRole("button", { name: "Đăng xuất", exact: true }).last();
  await signOut.click();
  await expect(page.getByText("Máy chủ đang gặp sự cố").first()).toBeVisible();
  fail = false;
  await signOut.click();
  await expect(page.getByText("Đã đăng xuất. Dữ liệu trên máy này vẫn còn.")).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length)).toBe(1);
});

test("S02: Bạn bè tách lời mời, yêu cầu theo dõi, lời mời đã gửi; đồng ý, từ chối đúng người; lỗi nói rõ", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const relation = { following: false, followPending: false, followsYou: false, friend: false, requestSent: false, requestReceived: false, blockedByMe: false, blockedByThem: false };
  const person = (id: number, extra = {}) => ({ id, displayName: `Người có tên rất là dài số ${id}`, avatarUrl: null, wcaId: null, isPrivate: false, relation: { ...relation, ...extra } });
  let fail = true;
  const { calls } = await setup(page, name => {
    if (name === "social.overview")
      return {
        friends: [person(1, { friend: true })], incomingFriendRequests: [{ ...person(2, { requestReceived: true }), mutualFriends: 3 }],
        followRequests: [person(3)], outgoingFriendRequests: [person(4, { requestSent: true })], following: [], followers: [],
      };
    if (name === "social.respondFriendRequest") return fail ? serverDown : { success: true };
    if (name === "social.search") return [];
    if (name === "friends.leaderboard") return { eventId: "333", type: "single", rows: [], friendCount: 1 };
    return undefined;
  });
  await page.goto("/community/friends");
  for (const title of ["Lời mời kết bạn (1)", "Yêu cầu theo dõi (1)", "Lời mời đã gửi (1)", "Bạn bè (1)"])
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  const incoming = page.getByRole("listitem").filter({ hasText: "số 2" });
  await incoming.getByRole("button", { name: "Đồng ý" }).click();
  await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
  await expect(incoming).toBeVisible();
  fail = false;
  await incoming.getByRole("button", { name: "Đồng ý" }).click();
  await expect.poll(() => calls.filter(call => call.name === "social.respondFriendRequest").map(call => call.input)).toEqual([
    { accountId: 2, accept: true }, { accountId: 2, accept: true },
  ]);
  await page.getByRole("listitem").filter({ hasText: "số 3" }).getByRole("button", { name: "Từ chối" }).click();
  await expect.poll(() => calls.find(call => call.name === "social.respondFollowRequest")?.input).toEqual({ accountId: 3, accept: false });
  await page.getByRole("searchbox", { name: "Tìm người" }).fill("khongco");
  await expect(page.getByText("Không thấy ai khớp với từ khoá này.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
