# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: account-session.spec.ts >> S02: Bạn bè tách lời mời, yêu cầu theo dõi, lời mời đã gửi; đồng ý, từ chối đúng người; lỗi nói rõ
- Location: e2e/account-session.spec.ts:148:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('heading', { name: 'Lời mời kết bạn (1)' })
Expected: visible
Timeout: 15000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('heading', { name: 'Lời mời kết bạn (1)' }) with timeout 15000ms
  - waiting for getByRole('heading', { name: 'Lời mời kết bạn (1)' })

```

```yaml
- link "Bỏ qua điều hướng":
  - /url: "#main-content"
- main:
  - alert:
    - heading "Đã xảy ra lỗi không mong muốn." [level=1]
    - paragraph: Tải lại trang để khôi phục ứng dụng.
    - button "Tải lại trang"
    - link "Về trang chủ":
      - /url: /
- navigation "Điều hướng chính":
  - link "Trang chủ":
    - /url: /
  - link "Cộng đồng":
    - /url: /community
  - link "Bấm giờ":
    - /url: /timer
  - link "Kết quả":
    - /url: /history
  - button "Thêm"
- region "Notifications alt+T"
```

# Test source

```ts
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
  163 |   await page.goto("/community/friends");
  164 |   for (const title of ["Lời mời kết bạn (1)", "Yêu cầu theo dõi (1)", "Lời mời đã gửi (1)", "Bạn bè (1)"])
> 165 |     await expect(page.getByRole("heading", { name: title })).toBeVisible();
      |                                                              ^ Error: expect(locator).toBeVisible() failed
  166 |   const incoming = page.getByRole("listitem").filter({ hasText: "số 2" });
  167 |   await incoming.getByRole("button", { name: "Đồng ý" }).click();
  168 |   await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
  169 |   await expect(incoming).toBeVisible();
  170 |   fail = false;
  171 |   await incoming.getByRole("button", { name: "Đồng ý" }).click();
  172 |   await expect.poll(() => calls.filter(call => call.name === "social.respondFriendRequest").map(call => call.input)).toEqual([
  173 |     { accountId: 2, accept: true }, { accountId: 2, accept: true },
  174 |   ]);
  175 |   await page.getByRole("listitem").filter({ hasText: "số 3" }).getByRole("button", { name: "Từ chối" }).click();
  176 |   await expect.poll(() => calls.find(call => call.name === "social.respondFollowRequest")?.input).toEqual({ accountId: 3, accept: false });
  177 |   await page.getByRole("searchbox", { name: "Tìm người" }).fill("khongco");
  178 |   await expect(page.getByText("Không thấy ai khớp với từ khoá này.")).toBeVisible();
  179 |   expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  180 | });
  181 | 
```