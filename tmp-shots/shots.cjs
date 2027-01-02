const { chromium, devices } = require("playwright");
const OUT = process.env.OUT;
const TAG = "sau";
const BASE = "https://cfopsolver.up.railway.app";
const S = "B+U2+L2+U2+R+F2+L%27+D2+F2+D+L2+B%27+L%27+D%27+R2+U+F%27+D+F2";
(async () => {
  require("fs").mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const [name, options] of [["may-tinh", { viewport: { width: 1280, height: 900 } }], ["dien-thoai", { ...devices["Pixel 7"] }]]) {
    const context = await browser.newContext({ ...options, locale: "vi-VN" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    try {
      // Đi đúng kiểu gây lỗi: xem khối 3D trắng ở trên trước, rồi chuyển trang trong app sang Solver.
      await page.goto(`${BASE}/timer`);
      await page.locator("canvas").first().waitFor({ state: "attached", timeout: 90000 });
      await page.waitForTimeout(6000);
      await page.screenshot({ path: `${OUT}/${TAG}-${name}-bam-gio.png` });
      await page.evaluate(url => history.pushState({}, "", url), `/learn/solve?k=cfop&s=${S}`);
      await page.getByText(/Xoay trước/).first().waitFor({ timeout: 90000 });
      await page.waitForTimeout(10000);
      const canvas = page.getByRole("img", { name: /Mô hình .* 3D/ }).first();
      await canvas.scrollIntoViewIfNeeded();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: `${OUT}/${TAG}-${name}-solver.png` });
      // Chiều ngược lại: từ Solver về Bấm giờ phải còn trắng ở trên.
      await page.evaluate(() => history.pushState({}, "", "/timer"));
      await page.locator("canvas").first().waitFor({ state: "attached", timeout: 90000 });
      await page.waitForTimeout(8000);
      await page.screenshot({ path: `${OUT}/${TAG}-${name}-ve-bam-gio.png` });
      // Mở thẳng link Solver, không đi qua trang nào trước.
      await page.goto(`${BASE}/learn/solve?k=cfop&s=${S}`);
      await page.getByText(/Xoay trước/).first().waitFor({ timeout: 90000 });
      await page.waitForTimeout(10000);
      await canvas.scrollIntoViewIfNeeded();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: `${OUT}/${TAG}-${name}-mo-thang.png` });
    } catch (error) {
      console.log(name, "loi", error.message);
      await page.screenshot({ path: `${OUT}/${TAG}-${name}-loi.png` });
    }
    console.log(name, "pageerrors", JSON.stringify(errors));
    await context.close();
  }
  await browser.close();
})();
