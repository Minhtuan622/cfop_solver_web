# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: qa-prod.spec.ts >> không có service worker >> chunk 404 sau khi web lên bản mới: tự tải lại đúng một lần rồi mở được trang
- Location: e2e/qa-prod.spec.ts:12:3

# Error details

```
Error: expect(page).toHaveURL(expected) failed

Expected pattern: /\/donate$/
Received string:  "http://127.0.0.1:3000/donate/"
Timeout: 15000ms

Call log:
  - Expect "toHaveURL" with timeout 15000ms
    34 × locator resolved to <html lang="vi" data-theme="light" data-season="noel">…</html>
       - unexpected value "http://127.0.0.1:3000/donate/"

```

```yaml
- link "Bỏ qua điều hướng":
  - /url: "#main-content"
- banner:
  - link "Cubivance — Trang chủ":
    - /url: /
    - text: Cubivance
  - navigation "Điều hướng chính":
    - link "Bấm giờ":
      - /url: /timer
    - button "Giải Rubik"
    - button "Luyện tập"
    - button "Thi đấu"
    - button "Cộng đồng"
    - button "Góc vui"
  - button "Tìm tính năng"
  - button "Thông báo WCA"
  - button "Tài khoản và tùy chọn"
- main:
  - heading "Ủng hộ dự án" [level=1]
  - region "Ủng hộ bằng tiền":
    - heading "Ủng hộ bằng tiền" [level=2]
    - paragraph: Khoản ủng hộ giúp chi trả máy chủ và thời gian phát triển.
    - 'img "Mã QR ủng hộ: Techcombank"'
    - paragraph: NGUYEN MINH TUAN · Techcombank
    - paragraph: 1903 4880 7190 11
    - paragraph: Quét bằng ứng dụng ngân hàng hoặc ví điện tử
    - button "Chép số tài khoản"
    - link "Tải QR":
      - /url: /donate/bank.png
    - status
  - region "Cách ủng hộ khác (miễn phí)":
    - heading "Cách ủng hộ khác (miễn phí)" [level=2]
    - link "Tặng một sao Cho kho mã nguồn trên GitHub.":
      - /url: https://github.com/Minhtuan622/cfop_solver_web
      - heading "Tặng một sao" [level=3]
      - text: Cho kho mã nguồn trên GitHub.
    - button "Chia sẻ Cho bạn bè cùng chơi Rubik."
    - heading "Báo lỗi, góp ý" [level=3]
    - text: Gặp lỗi thì ghi lại ở mục Báo lỗi trong nhóm Thông tin để mình sửa.
    - link "Đóng góp Mã nguồn, bản dịch hoặc tài liệu.":
      - /url: https://github.com/Minhtuan622/cfop_solver_web/pulls
      - heading "Đóng góp" [level=3]
      - text: Mã nguồn, bản dịch hoặc tài liệu.
    - paragraph: Cảm ơn bạn đã đồng hành!
  - button "Giáng sinh an lành. Xem về ngày lễ này": Giáng sinh an lành
- region "Notifications alt+T"
```

# Test source

```ts
  1   | import { expect, test, type Page } from "@playwright/test";
  2   | import { mockTrpc, serverDown } from "./helpers/mockTrpc";
  3   | 
  4   | /** Chạy trên bản production: chunk hỏng sau deploy, ngoại tuyến, tham số khôi phục không lọt ra ngoài. */
  5   | const loads = async (page: Page) => page.evaluate(() => Number(sessionStorage.getItem("qa-loads")));
  6   | const countLoads = (page: Page) => page.addInitScript(() => sessionStorage.setItem("qa-loads", String(Number(sessionStorage.getItem("qa-loads") ?? 0) + 1)));
  7   | const go = (page: Page, path: string) => page.evaluate(next => window.history.pushState(null, "", next), path);
  8   | 
  9   | test.describe("không có service worker", () => {
  10  |   test.use({ serviceWorkers: "block" });
  11  | 
  12  |   test("chunk 404 sau khi web lên bản mới: tự tải lại đúng một lần rồi mở được trang", async ({ page }) => {
  13  |     await countLoads(page);
  14  |     await mockTrpc(page, () => undefined);
  15  |     let broken = true;
  16  |     await page.route(/\/assets\/Donate-[^/]+\.js/, route => (broken ? route.fulfill({ status: 404, body: "" }) : route.continue()));
  17  |     await page.goto("/about");
  18  |     await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  19  |     page.on("request", request => { if (request.isNavigationRequest()) broken = false; });
  20  |     await go(page, "/donate");
  21  |     await expect(page.getByRole("img", { name: /Mã QR/ })).toBeVisible({ timeout: 20_000 });
  22  |     expect(await loads(page)).toBe(2);
> 23  |     await expect(page).toHaveURL(/\/donate$/);
      |                        ^ Error: expect(page).toHaveURL(expected) failed
  24  |   });
  25  | 
  26  |   test("chunk hỏng hẳn: tải lại một lần, không lặp; còn thanh điều hướng, nút Tải lại và Về trang chủ", async ({ page }) => {
  27  |     await countLoads(page);
  28  |     await mockTrpc(page, () => undefined);
  29  |     await page.route(/\/assets\/Donate-[^/]+\.js/, route => route.abort());
  30  |     await page.goto("/about");
  31  |     await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  32  |     await go(page, "/donate");
  33  |     await expect(page.getByRole("heading", { name: "Chưa tải được trang này" })).toBeVisible({ timeout: 20_000 });
  34  |     await page.waitForTimeout(3_000);
  35  |     expect(await loads(page)).toBe(2);
  36  |     await expect(page.getByRole("navigation").first()).toBeVisible();
  37  |     await expect(page.getByRole("button", { name: "Tải lại trang" })).toBeVisible();
  38  |     await page.getByRole("link", { name: "Về trang chủ" }).click();
  39  |     await expect(page).toHaveURL(url => url.pathname === "/");
  40  |     await expect(page.getByRole("heading", { name: "Chưa tải được trang này" })).toHaveCount(0);
  41  |   });
  42  | 
  43  |   test("đang bấm giờ mà chunk hỏng: không tải lại, lượt đang đo còn nguyên", async ({ page }) => {
  44  |     await countLoads(page);
  45  |     await page.addInitScript(() => { localStorage.setItem("cfop-timer-inspection", "off"); localStorage.setItem("cfop-language", "vi"); });
  46  |     await mockTrpc(page, () => undefined);
  47  |     await page.goto("/timer");
  48  |     await expect(page.locator(".cfop-digits-text").first()).toBeVisible();
  49  |     await page.keyboard.down("Space");
  50  |     await page.waitForTimeout(700);
  51  |     await page.keyboard.up("Space");
  52  |     await expect(page.locator("body")).toHaveAttribute("data-timer-focus", "true");
  53  |     await page.evaluate(() => window.dispatchEvent(new Event("vite:preloadError", { cancelable: true })));
  54  |     await page.waitForTimeout(1_500);
  55  |     expect(await loads(page)).toBe(1);
  56  |     await expect(page.locator("body")).toHaveAttribute("data-timer-focus", "true");
  57  |   });
  58  | 
  59  |   test("mã đặt lại mật khẩu không vào tiêu đề, đo lường hay yêu cầu nào khác", async ({ page }) => {
  60  |     const token = "ma-gia-khong-that-1234567890";
  61  |     const leaks: string[] = [];
  62  |     page.on("request", request => {
  63  |       const url = request.url();
  64  |       const body = request.postDataBuffer()?.toString("latin1") ?? "";
  65  |       const referrer = request.headers().referer ?? "";
  66  |       if ((url.includes(token) && !request.isNavigationRequest()) || body.includes(token) || (referrer.includes(token) && new URL(url).origin !== new URL(page.url()).origin)) leaks.push(url);
  67  |     });
  68  |     await mockTrpc(page, () => undefined);
  69  |     await page.goto(`/profile?reset=${token}`);
  70  |     await expect(page.getByLabel("Mật khẩu mới")).toBeVisible();
  71  |     expect(await page.title()).not.toContain(token);
  72  |     await page.evaluate(() => { setTimeout(() => { throw new Error("lỗi giả"); }, 0); });
  73  |     await page.waitForTimeout(1_500);
  74  |     await page.goto("/about");
  75  |     await page.waitForTimeout(1_000);
  76  |     expect(leaks).toEqual([]);
  77  |   });
  78  | 
  79  |   test("một trang vẽ hỏng: báo lỗi khác với lỗi tải, thanh điều hướng còn, trang khác vẫn mở", async ({ page }) => {
  80  |     await mockTrpc(page, name => (name === "feed.explore" ? { posts: [{ id: 1 }], nextCursor: null } : undefined));
  81  |     await page.goto("/community/explore");
  82  |     await expect(page.getByRole("heading", { name: "Đã xảy ra lỗi không mong muốn." })).toBeVisible();
  83  |     await expect(page.getByRole("navigation").first()).toBeVisible();
  84  |     await go(page, "/about");
  85  |     await expect(page.getByRole("heading", { level: 1, name: /Rubik/ })).toBeVisible();
  86  |   });
  87  | });
  88  | 
  89  | test("ngoại tuyến sau khi cài: trang đọc và cài đặt mở được; mục cần mạng báo ngắn, có mạng lại thì thử tiếp được", async ({ page, context, browserName }) => {
  90  |   test.skip(browserName !== "chromium", "Playwright chỉ kiểm được service worker khi ngoại tuyến trên Chromium");
  91  |   test.setTimeout(180_000);
  92  |   await page.goto("/");
  93  |   await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state ?? ""), { timeout: 60_000 }).toBe("activated");
  94  |   await page.reload();
  95  |   await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  96  |   await context.setOffline(true);
  97  |   for (const [path, name] of [["/timer", null], ["/settings", "Cài đặt"], ["/guide", null], ["/licenses", null], ["/duong-la", "Không tìm thấy trang"], ["/donate", null]] as const) {
  98  |     await page.goto(path);
  99  |     await expect(page.getByRole("main")).not.toBeEmpty();
  100 |     if (name) await expect(page.getByRole("heading", { name }).first(), path).toBeVisible();
  101 |     await expect(page.getByText(/Đang mất mạng nên chưa mở/), path).toHaveCount(0);
  102 |   }
  103 |   await page.goto("/profile");
  104 |   await expect(page.getByRole("main").getByRole("button", { name: "Thử lại" })).toBeVisible({ timeout: 30_000 });
  105 |   await expect(page.getByRole("main").getByRole("button", { name: "Đăng nhập", exact: true })).toHaveCount(0);
  106 |   await page.goto("/community/explore");
  107 |   await expect(page.getByRole("main").getByRole("button", { name: "Thử lại" }).first()).toBeVisible({ timeout: 40_000 });
  108 |   await context.setOffline(false);
  109 |   await page.reload();
  110 |   await expect(page.getByRole("main")).not.toBeEmpty();
  111 | });
  112 | 
```