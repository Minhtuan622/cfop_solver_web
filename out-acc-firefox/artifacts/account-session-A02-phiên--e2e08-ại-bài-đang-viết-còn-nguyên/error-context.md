# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: account-session.spec.ts >> A02: phiên hết hạn giữa chừng thì trang mời đăng nhập lại, bài đang viết còn nguyên
- Location: e2e/account-session.spec.ts:56:1

# Error details

```
Test timeout of 120000ms exceeded.
```

```
Error: locator.click: Test timeout of 120000ms exceeded.
Call log:
  - waiting for locator('form').filter({ has: getByRole('textbox', { name: 'Viết bài mới' }) }).getByRole('button', { name: 'Đăng', exact: true })
    - locator resolved to <button type="submit" data-loc="client/src/features/community/components/FeedList.tsx:157" class="inline-flex items-center justify-center gap-2 rounded-full font-semibold transition coarse:min-w-11 focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 bg-primary text-on-primary hover:bg-primary-hover px-4 py-2 text-sm whitespace-nowrap leading-none">Đăng</button>
  - attempting click action
    - waiting for element to be visible, enabled and stable
  - element was detached from the DOM, retrying

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - link "Bỏ qua điều hướng" [ref=e4] [cursor=pointer]:
    - /url: "#main-content"
  - banner [ref=e5]:
    - generic [ref=e6]:
      - link "Cubivance — Trang chủ" [ref=e7] [cursor=pointer]:
        - /url: /
        - generic [ref=e13]: Cubivance
      - navigation "Điều hướng chính" [ref=e14]:
        - link "Bấm giờ" [ref=e16] [cursor=pointer]:
          - /url: /timer
        - button "Giải Rubik" [ref=e19]
        - button "Luyện tập" [ref=e25]
        - button "Thi đấu" [ref=e31]
        - button "Cộng đồng" [ref=e37]
        - button "Góc vui" [ref=e43]
      - generic [ref=e47]:
        - button "Tìm tính năng" [ref=e48]
        - button "Thông báo WCA" [ref=e53]
        - button "Tài khoản và tùy chọn" [ref=e58]
  - main [ref=e67]:
    - generic [ref=e68]:
      - heading "Khám phá" [level=1] [ref=e69]
      - generic [ref=e72]:
        - generic [ref=e74]:
          - searchbox "Tìm bài viết" [ref=e75]
          - heading "Mới nhất" [level=2] [ref=e76]
          - generic [ref=e77]:
            - paragraph [ref=e84]: Chưa có bài nào
            - paragraph [ref=e85]: Bài công khai của mọi người sẽ hiện ở đây.
            - button "Đăng nhập để đăng bài đầu tiên" [ref=e87]
        - complementary [ref=e88]
  - region "Notifications alt+T"
```

# Test source

```ts
  1   | import { expect, test, type Page } from "@playwright/test";
  2   | import { Fail, mockTrpc, serverDown, type Reply } from "./helpers/mockTrpc";
  3   | 
  4   | /** A01 tùy chỉnh cột, A02 phiên hết hạn, đổi người dùng, liên kết, đăng xuất; S02 Bạn bè và lời mời đang chờ. Dữ liệu giả. */
  5   | 
  6   | const base = {
  7   |   id: 901, email: "nguoi-a@example.test", displayName: "Người A", bio: "", avatarUrl: "", goalMs: null, wcaId: null as string | null, isAdmin: false,
  8   |   createdAt: "2026-08-27T00:00:00.000Z", lastSignedIn: "2026-08-27T00:00:00.000Z",
  9   | };
  10  | const expired = new Fail("UNAUTHORIZED", 401, "CFOP_ACCOUNT_REQUIRED");
  11  | 
  12  | async function setup(page: Page, reply: Reply = () => undefined, account: typeof base | null = base) {
  13  |   const session = { account, over: false };
  14  |   const calls = await mockTrpc(page, (name, input) => {
  15  |     if (name === "cfopAccount.me") return session.account;
  16  |     if (session.over && !/^(cfopAccount\.(me|login|google|facebook|wca\.loginStatus)|feed\.explore)/.test(name)) { session.account = null; return expired; }
  17  |     const own = reply(name, input);
  18  |     if (own !== undefined) return own;
  19  |     if (name === "cfopAccount.logout") { session.account = null; return { success: true }; }
  20  |     if (name === "cfopAccount.wca.oauthStatus" || name === "cfopAccount.wca.loginStatus") return { configured: true };
  21  |     if (name === "cfopAccount.cloudState.get") return { payload: null, revision: null, updatedAt: null };
  22  |     if (name === "cfopAccount.sessions.list") return { sessions: [] };
  23  |     if (name === "social.privacy") return { province: "", isPrivate: false, messagePolicy: "everyone", activityVisibility: "everyone", autoPostAchievements: true };
  24  |     if (name === "social.overview") return { friends: [], incomingFriendRequests: [], outgoingFriendRequests: [], followRequests: [], following: [], followers: [] };
  25  |     return undefined;
  26  |   });
  27  |   await page.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
  28  |   return { session, calls };
  29  | }
  30  | 
  31  | const solve = (id: string) => ({
  32  |   id, durationMs: 12340, scramble: "R U R' U'", session: "Mặc định", createdAt: "2026-12-20T00:00:00.000Z",
  33  |   penalty: "none", note: "", tags: [], phaseSplits: [], eventId: "333",
  34  | });
  35  | 
  36  | test("A01: đổi cách chia cột ở desktop thì thẻ liên kết WCA vẫn đủ chỗ cho chữ", async ({ page }) => {
  37  |   await page.setViewportSize({ width: 1440, height: 900 });
  38  |   await setup(page);
  39  |   await page.goto("/profile");
  40  |   const hint = page.getByText("Liên kết WCA ID", { exact: true });
  41  |   await expect(hint).toBeVisible();
  42  |   const wordsPerLine = () =>
  43  |     hint.locator("xpath=ancestor::div[contains(@class,'@container')][1]").evaluate(card => {
  44  |       const text = [...card.querySelectorAll("p")].filter(item => item.getClientRects().length).at(-1)!;
  45  |       const range = document.createRange();
  46  |       range.selectNodeContents(text);
  47  |       const lines = new Set([...range.getClientRects()].map(box => Math.round(box.top))).size;
  48  |       return text.textContent!.trim().split(/\s+/).length / lines;
  49  |     });
  50  |   for (const width of [1024, 1100, 1280, 1366, 1440, 1536, 1920, 2560]) {
  51  |     await page.setViewportSize({ width, height: 900 });
  52  |     await expect.poll(wordsPerLine, { message: String(width) }).toBeGreaterThan(1.9);
  53  |   }
  54  | });
  55  | 
  56  | test("A02: phiên hết hạn giữa chừng thì trang mời đăng nhập lại, bài đang viết còn nguyên", async ({ page }) => {
  57  |   const { session, calls } = await setup(page);
  58  |   await page.goto("/community");
  59  |   const field = page.getByRole("textbox", { name: "Viết bài mới" });
  60  |   await field.fill("Bài viết dở khi phiên hết hạn");
  61  |   session.over = true;
> 62  |   await page.locator("form").filter({ has: field }).getByRole("button", { name: "Đăng", exact: true }).click();
      |                                                                                                        ^ Error: locator.click: Test timeout of 120000ms exceeded.
  63  |   await expect(page.getByText("Bạn cần đăng nhập để thực hiện việc này.").first()).toBeVisible();
  64  |   await expect(field).toHaveCount(0);
  65  |   await expect(page.getByRole("button", { name: /Đăng nhập/ }).first()).toBeVisible();
  66  |   // Đăng nhập lại (giả) thì bài còn đó.
  67  |   session.over = false;
  68  |   session.account = base;
  69  |   await page.reload();
  70  |   await expect(field).toHaveValue("Bài viết dở khi phiên hết hạn");
  71  |   expect(calls.filter(call => call.name === "feed.create")).toHaveLength(1);
  72  | });
  73  | 
  74  | test("A02: đổi người dùng trên cùng máy: dữ liệu người trước được cất riêng và lấy lại được", async ({ page }) => {
  75  |   const { session } = await setup(page);
  76  |   await page.addInitScript(rows => {
  77  |     if (localStorage.getItem("cfop-account-owner-v1")) return;
  78  |     localStorage.setItem("cfop-account-owner-v1", "901");
  79  |     localStorage.setItem("cfop-solve-history-v1", JSON.stringify(rows));
  80  |   }, [solve("a1"), solve("a2")]);
  81  |   const count = () => page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length as number);
  82  |   const owner = () => page.evaluate(() => localStorage.getItem("cfop-account-owner-v1"));
  83  |   await page.goto("/profile");
  84  |   await expect.poll(count).toBe(2);
  85  |   session.account = { ...base, id: 902, displayName: "Người B", email: "nguoi-b@example.test" };
  86  |   await page.reload();
  87  |   await expect.poll(owner).toBe("902");
  88  |   await expect.poll(count).toBe(0);
  89  |   await expect(page.getByRole("heading", { name: "Người B" }).first()).toBeVisible();
  90  |   session.account = base;
  91  |   await page.reload();
  92  |   await expect.poll(owner).toBe("901");
  93  |   await expect.poll(count).toBe(2);
  94  | });
  95  | 
  96  | test("A02: gỡ liên kết nói rõ hệ quả, hủy bằng Esc không gửi gì, lỗi thì báo, còn một cách thì không gỡ được", async ({ page }) => {
  97  |   let rows = [{ provider: "google", email: "a@example.test" }, { provider: "facebook", email: "b@example.test" }];
  98  |   let fail = true;
  99  |   const { calls } = await setup(page, (name, input) => {
  100 |     if (name === "cfopAccount.identities") return rows;
  101 |     if (name !== "cfopAccount.unlinkIdentity") return undefined;
  102 |     if (fail) return serverDown;
  103 |     rows = rows.filter(row => row.provider !== input.provider);
  104 |     return { success: true };
  105 |   });
  106 |   const sent = () => calls.filter(call => call.name === "cfopAccount.unlinkIdentity").length;
  107 |   await page.goto("/settings?group=account");
  108 |   const button = page.getByRole("button", { name: "Gỡ liên kết Google" });
  109 |   await button.click();
  110 |   const dialog = page.getByRole("dialog").or(page.getByRole("alertdialog"));
  111 |   await expect(dialog.getByText(/không đăng nhập bằng Google được nữa/)).toBeVisible();
  112 |   await page.keyboard.press("Escape");
  113 |   await expect(dialog).toHaveCount(0);
  114 |   await expect(button).toBeFocused();
  115 |   expect(sent()).toBe(0);
  116 |   await button.click();
  117 |   await dialog.getByRole("button", { name: "Gỡ liên kết", exact: true }).click();
  118 |   await expect(page.getByRole("alert").filter({ hasText: "Máy chủ" }).first()).toBeVisible();
  119 |   await expect(button).toBeEnabled();
  120 |   fail = false;
  121 |   await button.click();
  122 |   await dialog.getByRole("button", { name: "Gỡ liên kết", exact: true }).click();
  123 |   await expect(button).toHaveCount(0);
  124 |   await expect(page.getByRole("button", { name: "Gỡ liên kết Facebook" })).toBeDisabled();
  125 |   await expect(page.getByText("hãy liên kết thêm một cách đăng nhập khác trước")).toBeVisible();
  126 | });
  127 | 
  128 | test("A02: đăng xuất nói dữ liệu trên máy còn, và còn thật", async ({ page }) => {
  129 |   await page.setViewportSize({ width: 390, height: 844 });
  130 |   let fail = true;
  131 |   await setup(page, name => (name === "cfopAccount.logout" && fail ? serverDown : undefined));
  132 |   await page.addInitScript(rows => {
  133 |     if (localStorage.getItem("cfop-account-owner-v1")) return;
  134 |     localStorage.setItem("cfop-account-owner-v1", "901");
  135 |     localStorage.setItem("cfop-solve-history-v1", JSON.stringify(rows));
  136 |   }, [solve("a1")]);
  137 |   await page.goto("/settings?group=account");
  138 |   await page.getByRole("button", { name: "Thêm", exact: true }).last().click();
  139 |   const signOut = page.getByRole("button", { name: "Đăng xuất", exact: true }).last();
  140 |   await signOut.click();
  141 |   await expect(page.getByText("Máy chủ đang gặp sự cố").first()).toBeVisible();
  142 |   fail = false;
  143 |   await signOut.click();
  144 |   await expect(page.getByText("Đã đăng xuất. Dữ liệu trên máy này vẫn còn.")).toBeVisible();
  145 |   expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length)).toBe(1);
  146 | });
  147 | 
  148 | test("S02: Bạn bè tách lời mời, yêu cầu theo dõi, lời mời đã gửi; đồng ý, từ chối đúng người; lỗi nói rõ", async ({ page }) => {
  149 |   await page.setViewportSize({ width: 320, height: 568 });
  150 |   const relation = { following: false, followPending: false, followsYou: false, friend: false, requestSent: false, requestReceived: false, blockedByMe: false, blockedByThem: false };
  151 |   const person = (id: number, extra = {}) => ({ id, displayName: `Người có tên rất là dài số ${id}`, avatarUrl: null, wcaId: null, isPrivate: false, relation: { ...relation, ...extra } });
  152 |   let fail = true;
  153 |   const { calls } = await setup(page, name => {
  154 |     if (name === "social.overview")
  155 |       return {
  156 |         friends: [person(1, { friend: true })], incomingFriendRequests: [{ ...person(2, { requestReceived: true }), mutualFriends: 3 }],
  157 |         followRequests: [person(3)], outgoingFriendRequests: [person(4, { requestSent: true })], following: [], followers: [],
  158 |       };
  159 |     if (name === "social.respondFriendRequest") return fail ? serverDown : { success: true };
  160 |     if (name === "social.search") return [];
  161 |     return undefined;
  162 |   });
```