# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: account-acceptance.spec.ts >> A09 lối tiếp tục >> link cũ mang khối sang bộ giải đúng dữ liệu; trang trong nhóm và hồ sơ đã mất nói khác 404
- Location: e2e/account-acceptance.spec.ts:613:3

# Error details

```
Error: expect(locator).toHaveValue(expected) failed

Locator: locator('#home-scramble')
Expected pattern: /R U R' U'/
Timeout: 15000ms
Error: element(s) not found

Call log:
  - Expect "toHaveValue" locator('#home-scramble') with timeout 15000ms
  - waiting for locator('#home-scramble')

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
  - heading "Giải Rubik" [level=1]
  - navigation "Các bước giải":
    - list:
      - listitem:
        - button "Chọn phương pháp"
      - listitem:
        - button "Nhập khối"
      - listitem:
        - button "Làm theo" [disabled]
  - text: Nước · 00 / 04
  - strong: Lời giải
  - text: "Nước:"
  - strong: —
  - img "Mô hình 3×3×3 3D"
  - button "Đặt lại góc nhìn 3D"
  - group "Kiểu hiển thị":
    - button "3D" [pressed]
    - button "2D"
  - button "Làm lại" [disabled]
  - button "Trước" [disabled]
  - button "Phát"
  - button "Sau"
  - 'button "Tốc độ phát: 1×"'
  - strong: "Bước đầu đã sẵn sàng:"
  - text: 4 nước
  - strong: "Phần cuối:"
  - text: OLL + PLL · 2 giai đoạn · OLL solved · PLL skip
  - region "Làm theo":
    - paragraph: Bước 1 / 1 · 4 nước
    - heading "Cross" [level=2]
    - button "Bước trước" [disabled]
    - button "Bước sau" [disabled]
    - text: Xoay trước
    - code: z2
    - text: để Cross Trắng xuống dưới
    - progressbar "Tiến độ lời giải"
    - list:
      - listitem:
        - button "D"
      - listitem:
        - button "L"
      - listitem:
        - button "D'"
      - listitem:
        - button "L'"
    - paragraph: Bấm Tiếp để xem nước đầu tiên.
    - button "Lùi" [disabled]
    - button "Tiếp"
    - group: Xem cả lời giải
    - button "Chia sẻ link"
    - button "Sao chép lời giải"
    - group: Cách đọc ký hiệu
  - region "So sánh lời giải CFOP":
    - heading "So sánh lời giải CFOP" [level=2]
    - paragraph: Tìm thêm các phương án từ cùng trạng thái và màu Cross. Lời giải hiện tại được giữ nguyên.
    - article:
      - heading "Phương án gốc" [level=3]
      - paragraph: Yêu cầu CROSS · đạt CROSS
      - term: Nước xoay
      - definition: "4"
      - term: Nước mở đầu
      - definition: "4"
      - term: Xoay cả khối
      - definition: "0"
      - term: Nước đến hết F2L
      - definition: "4"
      - term: Nước sau F2L
      - definition: "0"
      - paragraph: Đang làm theo
    - group: Chi tiết loại nước
    - status
    - 'button "Tìm thêm: XCROSS"'
    - paragraph: Đếm ký hiệu trong chuỗi thực thi (nước 180° tính một, x/y/z đếm riêng, chưa tính xoay trước). Không dự đoán tốc độ, fingertrick hay khẳng định tối ưu toàn cục. So sánh cùng mốc cuối giai đoạn đã kiểm chứng Cross và đủ 4 cặp F2L, kể cả khi mở đầu khác nhau. Chỉ đếm nước, không tính xoay cả khối.
  - region "So sánh lời giải của bạn":
    - heading "So sánh lời giải của bạn" [level=2]
    - paragraph: Kiểm tra chuỗi nước từ đúng trạng thái đầu với phương án bộ giải đang chọn. Chỉ xử lý trên thiết bị, không lưu vào lịch sử.
    - button "Nhập lời giải của bạn"
  - region "Viết lại ký hiệu bỏ xoay cả khối":
    - heading "Viết lại ký hiệu bỏ xoay cả khối" [level=2]
    - paragraph: Kiểm tra phương án đang chọn và đổi ký hiệu các nước theo hướng cầm ban đầu. Không tự thay lời giải đang phát.
    - button "Kiểm tra và bỏ ký hiệu x/y/z"
    - paragraph: Mỗi ký hiệu xoay tầng (wide, slice hay 180°) tính một; ký hiệu x/y/z đếm riêng, không tính xoay chuẩn bị. Đây chỉ là phép viết lại tương đương về trạng thái; không khẳng định ít đổi cách cầm thực tế hơn, fingertrick dễ hơn, nhanh hơn hoặc tối ưu.
- region "Notifications alt+T"
```

# Test source

```ts
  517 |       for (const [name, value] of fields) await expect(main.getByRole("textbox", { name })).toHaveValue(value);
  518 |       next = null;
  519 |       await send.click();
  520 |       await expect(main.getByRole("heading", { name: done })).toBeFocused();
  521 |       const sent = calls.filter(item => item.name === call);
  522 |       expect(sent).toHaveLength(3);
  523 |     }
  524 |   });
  525 | 
  526 |   test("bỏ được thông tin thiết bị; từ bộ giải sang không mang theo địa chỉ hay scramble", async ({ page }) => {
  527 |     const { calls } = await setup(page, null, name => (name === "feedback.reportBug" ? { ok: true } : undefined));
  528 |     await page.goto("/report-bug?category=solver&reset=bi-mat&scramble=R%20U");
  529 |     const main = page.getByRole("main");
  530 |     await expect(main.getByRole("combobox", { name: "Lỗi ở đâu" })).toHaveText(/Bộ giải/);
  531 |     // Mặc định không kèm gì; bật lên thì thấy trước đúng những gì sẽ gửi, bỏ ra được.
  532 |     await expect(main.getByText("Sẽ gửi kèm")).toHaveCount(0);
  533 |     const attach = main.getByRole("checkbox", { name: "Đính kèm thông tin thiết bị" });
  534 |     await attach.press("Space");
  535 |     await expect(main.getByText("Sẽ gửi kèm")).toBeVisible();
  536 |     await expect(main).not.toContainText("bi-mat");
  537 |     await attach.press("Space");
  538 |     await expect(main.getByText("Sẽ gửi kèm")).toHaveCount(0);
  539 |     await main.getByRole("textbox", { name: "Tóm tắt" }).fill("Bộ giải đứng im");
  540 |     await main.getByRole("textbox", { name: "Các bước để gặp lỗi" }).fill("Mở bộ giải rồi bấm giải");
  541 |     await main.getByRole("button", { name: "Gửi báo lỗi", exact: true }).click();
  542 |     await expect.poll(() => calls.find(call => call.name === "feedback.reportBug")?.input.environment).toBe(null);
  543 |     expect(JSON.stringify(calls)).not.toContain("bi-mat");
  544 |   });
  545 | 
  546 |   test("email tắt: nói GitHub công khai trước; mở nháp bị chặn vẫn có link; chép hỏng có ô chép tay; liên hệ nói cách khác", async ({ page }) => {
  547 |     await setup(page, null, name => (name === "feedback.bugReportStatus" ? { email: false } : undefined));
  548 |     await page.addInitScript(() => {
  549 |       window.open = () => null;
  550 |       Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.reject(new Error("no")) } });
  551 |       document.execCommand = () => false;
  552 |     });
  553 |     await page.goto("/report-bug");
  554 |     const main = page.getByRole("main");
  555 |     await expect(main.getByText(/GitHub: ai cũng đọc được/)).toBeVisible();
  556 |     await expect(main.getByRole("textbox", { name: /Email để mình phản hồi/ })).toHaveCount(0);
  557 |     await main.getByRole("textbox", { name: "Tóm tắt" }).fill("Đồng hồ không dừng");
  558 |     await main.getByRole("textbox", { name: "Các bước để gặp lỗi" }).fill("Mở Bấm giờ rồi giữ phím cách");
  559 |     await main.getByRole("button", { name: "Gửi báo lỗi trên GitHub" }).click();
  560 |     await expect(main.getByText(/chưa được gửi cho tới khi/)).toBeVisible();
  561 |     await expect(main.getByRole("link", { name: "Không thấy tab mới? Mở bản nháp" })).toHaveAttribute("href", /github\.com\/.*issues\/new/);
  562 |     await main.getByRole("button", { name: "Sao chép nội dung" }).click();
  563 |     await expect(main.getByRole("textbox", { name: "Nội dung để chép tay" })).toHaveValue(/Đồng hồ không dừng/);
  564 |     await page.goto("/contact");
  565 |     await expect(page.getByRole("heading", { name: "Form đang tạm tắt" })).toBeVisible();
  566 |     await expect(page.getByRole("main").getByRole("textbox")).toHaveCount(0);
  567 |   });
  568 | });
  569 | 
  570 | test.describe("A08 ủng hộ", () => {
  571 |   for (const size of [{ width: 280, height: 653 }, { width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  572 |     test(`QR đúng tỷ lệ, chép bị chặn, ảnh hỏng, tối ở ${size.width}`, async ({ page }) => {
  573 |       await page.setViewportSize(size);
  574 |       await setup(page, null);
  575 |       await page.addInitScript(() => localStorage.setItem("cfop-theme", "dark"));
  576 |       await page.goto("/support");
  577 |       await expect(page).toHaveURL(/\/donate$/);
  578 |       const code = page.getByRole("img", { name: /^Mã QR ủng hộ/ });
  579 |       await expect(code).toBeVisible();
  580 |       const shape = await code.evaluate(node => ({ ratio: node.clientWidth / node.clientHeight, natural: (node as HTMLImageElement).naturalWidth / (node as HTMLImageElement).naturalHeight, ground: getComputedStyle(node).backgroundColor }));
  581 |       expect(Math.abs(shape.ratio - shape.natural)).toBeLessThan(0.02);
  582 |       expect(shape.ground).toBe("rgb(255, 255, 255)");
  583 |       expect(await overflow(page)).toBeLessThanOrEqual(0);
  584 |       await page.evaluate(() => {
  585 |         Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.reject(new Error("no")) } });
  586 |         document.execCommand = () => false;
  587 |       });
  588 |       await page.getByRole("button", { name: "Chép số tài khoản" }).click();
  589 |       await expect(page.getByText(/Trình duyệt không cho chép/)).toBeVisible();
  590 |       await expect(page.getByText("Đã chép số tài khoản")).toHaveCount(0);
  591 |       await page.route("**/donate/bank.png*", route => route.abort());
  592 |       await page.reload();
  593 |       await expect(page.getByText("Chưa tải được ảnh QR.")).toBeVisible();
  594 |       await expect(page.getByRole("button", { name: "Chép số tài khoản" })).toBeVisible();
  595 |     });
  596 |   }
  597 | });
  598 | 
  599 | test.describe("A09 lối tiếp tục", () => {
  600 |   test("404: tải lại, Back và Forward không lặp chuyển hướng", async ({ page }) => {
  601 |     await setup(page, null);
  602 |     await page.goto("/about");
  603 |     await page.goto("/khong/co/trang?x=1");
  604 |     await expect(page.getByRole("heading", { level: 1, name: "Không tìm thấy trang" })).toBeVisible();
  605 |     await page.reload();
  606 |     await expect(page).toHaveURL(/\/khong\/co\/trang\?x=1$/);
  607 |     await page.goBack();
  608 |     await expect(page).toHaveURL(/\/about$/);
  609 |     await page.goForward();
  610 |     await expect(page.getByRole("heading", { level: 1, name: "Không tìm thấy trang" })).toBeVisible();
  611 |   });
  612 | 
  613 |   test("link cũ mang khối sang bộ giải đúng dữ liệu; trang trong nhóm và hồ sơ đã mất nói khác 404", async ({ page }) => {
  614 |     await setup(page, null, name => (name === "groups.get" || name === "social.profile" ? new Fail("NOT_FOUND", 404) : undefined));
  615 |     await page.goto("/?k=cfop&s=R%20U%20R'%20U'");
  616 |     await expect(page).toHaveURL(/\/learn\/solve/);
> 617 |     await expect(page.locator("#home-scramble")).toHaveValue(/R U R' U'/);
      |                                                  ^ Error: expect(locator).toHaveValue(expected) failed
  618 |     await page.goto("/community/g/99");
  619 |     await expect(page.getByText("Không tìm thấy nhóm")).toBeVisible();
  620 |     await page.goto("/community/u/99");
  621 |     await expect(page.getByText("Không tìm thấy người này")).toBeVisible();
  622 |   });
  623 | });
  624 | 
```