import { chromium, devices } from "@playwright/test";
const URL = "http://127.0.0.1:4173/learn/review?lane=roux";
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
async function open(options) {
  const context = await browser.newContext({ ...options, locale: "vi-VN", serviceWorkers: "block" });
  await context.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(URL);
  await page.getByText("Danh mục Roux").waitFor({ timeout: 90000 });
  return { context, page };
}
const sizes = [
  ["may-tinh", { viewport: { width: 1280, height: 900 } }],
  ["dien-thoai", { ...devices["iPhone 13"], defaultBrowserType: undefined }],
];
for (const [name, options] of sizes) {
  for (const [set, group] of [["CMLL", "H"], ["LSE", "EO"], ["LSE", "ULUR"]]) {
    const { context, page } = await open(options);
    try {
      if (set === "LSE") {
        await page.locator("[data-page-options]").first().click();
        await page.getByRole("radio", { name: /^LSE/ }).click();
        await page.keyboard.press("Escape");
      }
      await page.getByText("Danh mục Roux").click();
      await page.getByText(group, { exact: true }).first().click();
      const cards = page.locator('svg[role="img"][aria-label^="' + set + "-" + group + '"]');
      await cards.first().waitFor({ timeout: 60000 });
      await cards.first().evaluate(node => node.scrollIntoView({ block: "start" }));
      await page.waitForTimeout(3000);
      await page.screenshot({ path: `shots/${name}-${group}.jpg`, type: "jpeg", quality: 85 });
      if (group !== "H") {
        await cards.first().click();
        await page.waitForTimeout(3000);
        await page.screenshot({ path: `shots/${name}-${group}-xem.jpg`, type: "jpeg", quality: 85 });
      }
    } catch (error) {
      errors.push(`${name} ${group}: ${error.message}`);
      await page.screenshot({ path: `shots/${name}-${group}-loi.jpg`, type: "jpeg", quality: 70 });
    }
    await context.close();
  }
}
console.log(errors.join("\n") || "no errors");
await browser.close();
