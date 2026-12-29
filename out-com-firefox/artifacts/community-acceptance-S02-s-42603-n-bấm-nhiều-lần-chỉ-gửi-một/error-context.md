# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: community-acceptance.spec.ts >> S02 soạn bài >> ảnh và bình chọn xem lại, bỏ từng phần; gửi lỗi giữ nguyên; bấm nhiều lần chỉ gửi một
- Location: e2e/community-acceptance.spec.ts:81:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('Đã đăng bài.')
Expected: visible
Error: strict mode violation: getByText('Đã đăng bài.') resolved to 2 elements:
    1) <div class="" data-title="">Đã đăng bài.</div> aka getByText('Đã đăng bài.').first()
    2) <div class="" data-title="">Đã đăng bài.</div> aka getByText('Đã đăng bài.').nth(1)

Call log:
  - Expect "toBeVisible" getByText('Đã đăng bài.') with timeout 15000ms
  - waiting for getByText('Đã đăng bài.')

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - link "Bỏ qua điều hướng" [ref=e4] [cursor=pointer]:
    - /url: "#main-content"
  - main [ref=e8]:
    - generic [ref=e9]:
      - heading "Bảng tin" [level=1] [ref=e10]
      - generic [ref=e14]:
        - generic [ref=e16]:
          - generic [aria-hidden] [ref=e17]: F
          - textbox "Viết bài mới" [ref=e19]:
            - /placeholder: Hôm nay bạn luyện gì?
        - region "7 ngày luyện tập của bạn" [ref=e20]:
          - generic [ref=e21]:
            - heading "7 ngày luyện tập của bạn" [level=2] [ref=e27]
            - link "Bấm giờ" [ref=e28] [cursor=pointer]:
              - /url: /timer
          - paragraph [ref=e29]: 7 ngày qua bạn chưa bấm giờ lần nào trên máy này. Giải vài lần là có tổng kết ở đây.
        - region "Công thức của ngày" [ref=e30]:
          - generic [ref=e31]:
            - heading "Công thức của ngày" [level=2] [ref=e37]
            - link "Thư viện công thức" [ref=e38] [cursor=pointer]:
              - /url: /learn/catalog
          - generic [ref=e39]:
            - img "Xem trước Z perm" [ref=e41]
            - generic [ref=e42]:
              - paragraph [ref=e43]: Z perm
              - paragraph [ref=e44]: PLL
              - paragraph [ref=e45]: M' U M2 U M2 U M' U2 M2
        - region "Gợi ý cho bạn" [ref=e46]:
          - generic [ref=e47]:
            - heading "Gợi ý cho bạn" [level=2] [ref=e48]
            - paragraph [ref=e49]: Kết bạn, theo dõi hay vào nhóm để bảng tin có bài của người bạn quen. Trong lúc đó, đây là bài công khai mới nhất trong cộng đồng.
          - generic [ref=e50]:
            - paragraph [ref=e57]: Chưa có bài nào
            - paragraph [ref=e58]: Bài công khai của mọi người sẽ hiện ở đây.
  - navigation "Điều hướng chính" [ref=e59]:
    - link "Trang chủ" [ref=e60] [cursor=pointer]:
      - /url: /
    - link "Cộng đồng" [ref=e66] [cursor=pointer]:
      - /url: ""
    - link "Bấm giờ" [ref=e74] [cursor=pointer]:
      - /url: /timer
    - link "Kết quả" [ref=e81] [cursor=pointer]:
      - /url: /history
    - button "Thêm" [ref=e88]
  - region "Notifications alt+T":
    - list:
      - listitem [ref=e95]:
        - button "Close toast" [ref=e96] [cursor=pointer]
        - generic [ref=e103]: Đã đăng bài.
      - listitem [ref=e105]:
        - button "Close toast" [ref=e106] [cursor=pointer]
        - generic [ref=e113]: Đã đăng bài.
      - listitem [ref=e115]:
        - button "Close toast" [ref=e116] [cursor=pointer]
        - generic [ref=e123]: Máy chủ đang gặp sự cố. Vui lòng thử lại sau ít phút.
```

# Test source

```ts
  11  |   likedByMe: false, poll: null, mine: false, canEdit: false, canDelete: false, saved: false, canShare: true, shared: null, group: null, mentions: [], ...extra,
  12  | });
  13  | 
  14  | async function setup(context: BrowserContext, reply: Reply, signedIn = true) {
  15  |   const calls = await mockTrpc(context, async (name, input) => {
  16  |     const own = await reply(name, input);
  17  |     if (own !== undefined) return own;
  18  |     if (name === "cfopAccount.me") return signedIn ? account : null;
  19  |     if (name === "social.privacy") return { province: "", isPrivate: false, messagePolicy: "everyone", activityVisibility: "everyone", autoPostAchievements: true };
  20  |     if (name === "social.overview") return { friends: [{ id: 1, displayName: "Bạn", avatarUrl: "", wcaId: null, relation: {} }], incomingFriendRequests: [], outgoingFriendRequests: [], followRequests: [], following: [], followers: [] };
  21  |     return undefined;
  22  |   });
  23  |   await context.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
  24  |   return calls;
  25  | }
  26  | 
  27  | const inCard = (target: Locator) =>
  28  |   target.evaluate(element => {
  29  |     element.scrollIntoView({ block: "center", behavior: "instant" });
  30  |     const box = element.getBoundingClientRect();
  31  |     const card = element.closest("article")!.getBoundingClientRect();
  32  |     const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
  33  |     return Boolean(hit && element.contains(hit)) && box.left >= card.left - 1 && box.right <= card.right + 1;
  34  |   });
  35  | 
  36  | test.describe("S01 lệnh dưới bài theo vai và số đếm", () => {
  37  |   test.use({ hasTouch: true });
  38  |   const groupPost = post(3, { canShare: false, group: { id: 5, name: "Nhóm kín thử nghiệm tên dài", joinPolicy: "invite" }, commentCount: 99, reactions: { like: 99, haha: 0, wow: 0 }, likeCount: 99 });
  39  |   const rich = post(2, {
  40  |     mine: true, canEdit: true, canDelete: true, commentCount: 1000, reactions: { like: 900, haha: 90, wow: 10 }, likeCount: 1000,
  41  |     images: [{ id: 1, url: PIXEL, width: 100, height: 100 }, { id: 2, url: PIXEL, width: 100, height: 100 }],
  42  |     poll: { options: [{ id: 1, label: "Lựa chọn rất dài không có chỗ nào để ngắt ngoài khoảng trắng", votes: 3 }, { id: 2, label: "Hai", votes: 1 }], totalVotes: 4, myOptionId: 1 },
  43  |   });
  44  |   for (const width of [280, 320]) {
  45  |     for (const [role, signedIn, want] of [["khách", false, [2, 3, 3]], ["thành viên", true, [4, 5, 4]]] as const) {
  46  |       test(`${role} ở ${width}px: đủ lệnh được phép, không thừa, bấm được hết`, async ({ page, context }) => {
  47  |         await page.setViewportSize({ width, height: 653 });
  48  |         await setup(context, name => (name === "feed.explore" ? { posts: [post(1), rich, groupPost], nextCursor: null } : undefined), signedIn);
  49  |         await page.goto("/community/explore");
  50  |         await expect(page.getByRole("article")).toHaveCount(3);
  51  |         const seen: number[] = [];
  52  |         for (let at = 0; at < 3; at += 1) {
  53  |           const card = page.getByRole("article").nth(at);
  54  |           const actions = card.locator("[data-post-actions]").getByRole("button");
  55  |           const count = await actions.count();
  56  |           for (let n = 0; n < count; n += 1) expect(await inCard(actions.nth(n)), `bài ${at + 1} nút ${n + 1}`).toBe(true);
  57  |           seen.push(count);
  58  |           expect(await card.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  59  |         }
  60  |         // Khách: thích, bình luận (và danh sách người thả khi đã có); thành viên thêm chọn cảm xúc, chia sẻ, gửi tin. Bài nhóm không có nút chia sẻ.
  61  |         expect(seen[0]! < seen[1]! || seen[0] === seen[1]).toBe(true);
  62  |         expect(seen[1]).toBeGreaterThanOrEqual(want[1]);
  63  |         await expect(page.getByRole("article").nth(2).getByRole("button", { name: "Chia sẻ lên trang của bạn" })).toHaveCount(0);
  64  |         await expect(page.getByRole("button", { name: "Gửi qua tin nhắn" })).toHaveCount(signedIn ? 3 : 0);
  65  |         await expect(page.getByRole("button", { name: /^Tuỳ chọn cho bài/ })).toHaveCount(signedIn ? 3 : 0);
  66  |         if (!signedIn) return;
  67  |         await page.getByRole("button", { name: "Tuỳ chọn cho bài của Người viết 1" }).click();
  68  |         await expect(page.getByRole("menuitem", { name: "Sửa" })).toHaveCount(0);
  69  |         await expect(page.getByRole("menuitem", { name: "Xoá" })).toHaveCount(0);
  70  |         await page.keyboard.press("Escape");
  71  |         await page.getByRole("button", { name: "Tuỳ chọn cho bài của Người viết 2" }).click();
  72  |         await expect(page.getByRole("menuitem", { name: "Xoá" })).toBeVisible();
  73  |       });
  74  |     }
  75  |   }
  76  | });
  77  | 
  78  | test.describe("S02 soạn bài", () => {
  79  |   test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  80  | 
  81  |   test("ảnh và bình chọn xem lại, bỏ từng phần; gửi lỗi giữ nguyên; bấm nhiều lần chỉ gửi một", async ({ page, context }) => {
  82  |     let mode: "fail" | "slow" = "fail";
  83  |     const calls = await setup(context, async name => {
  84  |       if (name !== "feed.create") return undefined;
  85  |       if (mode === "fail") return serverDown;
  86  |       await new Promise(resolve => setTimeout(resolve, 600));
  87  |       return { id: 9 };
  88  |     });
  89  |     await page.goto("/community");
  90  |     const field = page.getByRole("textbox", { name: "Viết bài mới" });
  91  |     await field.fill("Câu hỏi thử");
  92  |     const form = page.locator("form").filter({ has: field });
  93  |     await form.locator("input[type=file]").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from(PIXEL.split(",")[1]!, "base64") });
  94  |     await expect(form.getByRole("img", { name: "Ảnh 1 sẽ đăng" })).toBeVisible();
  95  |     await form.getByRole("button", { name: "Bình chọn", exact: true }).click();
  96  |     await form.getByRole("textbox", { name: "Lựa chọn 1" }).fill("Có");
  97  |     await form.getByRole("textbox", { name: "Lựa chọn 2" }).fill("Không");
  98  |     await expect(form.locator("[data-composer-audience]")).toHaveText(/Đăng lên trang của bạn. Mọi người xem được/);
  99  |     const submit = form.getByRole("button", { name: "Đăng", exact: true });
  100 |     await submit.click();
  101 |     await expect.poll(() => calls.filter(call => call.name === "feed.create").length).toBe(1);
  102 |     await expect(submit).toBeEnabled();
  103 |     await expect(field).toHaveValue("Câu hỏi thử");
  104 |     await expect(form.getByRole("img", { name: "Ảnh 1 sẽ đăng" })).toBeVisible();
  105 |     await expect(form.getByRole("textbox", { name: "Lựa chọn 2" })).toHaveValue("Không");
  106 |     await form.getByRole("button", { name: "Bỏ ảnh 1" }).click();
  107 |     await expect(form.getByRole("img", { name: "Ảnh 1 sẽ đăng" })).toHaveCount(0);
  108 |     await expect(form.getByRole("textbox", { name: "Lựa chọn 1" })).toHaveValue("Có");
  109 |     mode = "slow";
  110 |     await submit.evaluate(button => { (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click(); });
> 111 |     await expect(page.getByText("Đã đăng bài.")).toBeVisible();
      |                                                  ^ Error: expect(locator).toBeVisible() failed
  112 |     expect(calls.filter(call => call.name === "feed.create")).toHaveLength(2);
  113 |     expect(calls.filter(call => call.name === "feed.create")[1]!.input).toMatchObject({ text: "Câu hỏi thử", poll: ["Có", "Không"], images: [] });
  114 |     await expect(field).toHaveValue("");
  115 |   });
  116 | 
  117 |   test("nháp theo từng ngữ cảnh: nhóm và bảng tin không lẫn nhau, tải lại vẫn còn", async ({ page, context }) => {
  118 |     const group = { id: 5, name: "Nhóm thử", description: "", joinPolicy: "invite", memberCount: 3, myRole: "member", canRead: true, invited: false };
  119 |     await setup(context, name => (name === "groups.get" ? group : undefined));
  120 |     await page.goto("/community");
  121 |     await page.getByRole("textbox", { name: "Viết bài mới" }).fill("nháp bảng tin");
  122 |     await page.goto("/community/g/5");
  123 |     const field = page.getByRole("textbox", { name: "Viết bài mới" });
  124 |     await expect(field).toHaveValue("");
  125 |     await field.fill("nháp nhóm");
  126 |     await expect(page.getByText("Đăng vào nhóm Nhóm thử. Chỉ thành viên đọc được.")).toBeVisible();
  127 |     await page.waitForTimeout(600);
  128 |     await page.goto("/community");
  129 |     await expect(page.getByRole("textbox", { name: "Viết bài mới" })).toHaveValue("nháp bảng tin");
  130 |   });
  131 | 
  132 |   test("bài bị gỡ, bài gốc không xem được: báo đúng mà không lộ nội dung", async ({ page, context }) => {
  133 |     await setup(context, (name, input) => {
  134 |       if (name !== "feed.post") return undefined;
  135 |       return input.postId === 404 ? new Fail("NOT_FOUND", 404, "bí mật") : post(1, { achievement: { kind: "share", postId: 2 }, shared: null });
  136 |     });
  137 |     await page.goto("/community/p/404");
  138 |     await expect(page.getByRole("link", { name: /Cộng đồng/ }).first()).toBeVisible();
  139 |     await expect(page.getByText("bí mật")).toHaveCount(0);
  140 |     await page.goto("/community/p/1");
  141 |     await expect(page.getByText("Bài gốc không còn hoặc bạn không xem được.")).toBeVisible();
  142 |   });
  143 | 
  144 |   test("tìm bài: rỗng và lỗi nói khác nhau, có thử lại", async ({ page, context }) => {
  145 |     test.slow();
  146 |     let fail = false;
  147 |     await setup(context, name => (name === "feed.search" && fail ? serverDown : undefined));
  148 |     await page.goto("/community/explore");
  149 |     const search = page.getByRole("searchbox", { name: "Tìm bài viết" });
  150 |     await search.fill("khongco");
  151 |     await expect(page.getByText("Không thấy bài nào khớp")).toBeVisible();
  152 |     fail = true;
  153 |     await search.fill("khongco2");
  154 |     await expect(page.getByRole("main").getByRole("button", { name: "Thử lại" })).toBeVisible({ timeout: 40_000 });
  155 |     await expect(page.getByText("Không thấy bài nào khớp")).toHaveCount(0);
  156 |     fail = false;
  157 |     await page.getByRole("main").getByRole("button", { name: "Thử lại" }).click();
  158 |     await expect(page.getByText("Không thấy bài nào khớp")).toBeVisible();
  159 |   });
  160 | 
  161 |   test("đóng ảnh và đóng bình luận vẫn ở đúng chỗ đang đọc", async ({ page, context }) => {
  162 |     const list = Array.from({ length: 8 }, (_, at) => post(at + 1, at === 5 ? { images: [{ id: 1, url: PIXEL, width: 400, height: 300 }] } : {}));
  163 |     await setup(context, name => (name === "feed.explore" ? { posts: list, nextCursor: null } : name === "feed.comments" ? { comments: [], nextCursor: null } : undefined));
  164 |     await page.goto("/community/explore");
  165 |     const image = page.getByRole("button", { name: "Xem ảnh 1 của Người viết 6" });
  166 |     await image.scrollIntoViewIfNeeded();
  167 |     await page.waitForTimeout(400);
  168 |     const before = await page.evaluate(() => window.scrollY);
  169 |     await image.click();
  170 |     await expect(page.getByRole("dialog")).toBeVisible();
  171 |     await page.keyboard.press("Escape");
  172 |     await expect(page.getByRole("dialog")).toHaveCount(0);
  173 |     await expect(image).toBeFocused();
  174 |     expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(10);
  175 |     const comment = page.locator('[data-feed-post="6"]').getByRole("button", { name: /^Bình luận/ });
  176 |     await comment.click();
  177 |     await expect(comment).toHaveAttribute("aria-expanded", "true");
  178 |     await comment.click();
  179 |     await expect(comment).toBeInViewport();
  180 |   });
  181 | 
  182 |   test("?layout=1: hộp bố cục giải thích màn hẹp, đổi thứ tự, công tắc, Về mặc định và Xong", async ({ page, context }) => {
  183 |     for (const size of [{ width: 390, height: 844 }, { width: 568, height: 320 }]) {
  184 |       await page.setViewportSize(size);
  185 |       if (size.width === 390) await setup(context, () => undefined);
  186 |       await page.goto("/community?layout=1");
  187 |       const dialog = page.getByRole("dialog", { name: "Tuỳ chỉnh bố cục" });
  188 |       await expect(dialog.getByText("Màn này chỉ đủ chỗ cho cột bài")).toBeVisible();
  189 |       await expect(page).toHaveURL(/\/community$/);
  190 |       const order = () => dialog.getByRole("switch").evaluateAll(items => items.map(item => item.id));
  191 |       const first = await order();
  192 |       await dialog.getByRole("button", { name: "Đưa Thẻ của bạn xuống" }).click();
  193 |       expect(await order()).not.toEqual(first);
  194 |       // Ô bật tắt thật nằm ẩn dưới hình vẽ nên bấm bằng bàn phím.
  195 |       await dialog.getByRole("switch").last().press("Space");
  196 |       await expect(dialog.getByRole("switch").last()).not.toBeChecked();
  197 |       await dialog.getByRole("button", { name: "Về mặc định" }).click();
  198 |       expect(await order()).toEqual(first);
  199 |       await dialog.getByRole("button", { name: "Xong" }).click();
  200 |       await expect(dialog).toHaveCount(0);
  201 |     }
  202 |   });
  203 | });
  204 | 
  205 | const message = (id: number, content: string, extra: Record<string, unknown> = {}) => ({
  206 |   id, author: { id: 950, displayName: "Lan", avatarUrl: "" }, content, hidden: false, recalled: false, image: null, createdAt: "2026-12-21T00:00:00.000Z", mine: false,
  207 |   reactions: { like: 0, haha: 0, wow: 0 }, myReaction: null, replyTo: null, mentions: [], mentionsMe: false, pinned: false, forwarded: false, edited: false, canEdit: false, ...extra,
  208 | });
  209 | const mine = { mine: true, canEdit: true, author: { id: 731, displayName: "Fixture", avatarUrl: "" } };
  210 | const thread = (extra: Record<string, unknown> = {}) => ({
  211 |   id: 10, kind: "direct", person: { id: 910, displayName: "Lan", avatarUrl: "", wcaId: null, isPrivate: false, canSend: true }, online: false, group: null, canSend: true, reads: [],
```