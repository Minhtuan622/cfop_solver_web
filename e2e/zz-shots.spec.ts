import { expect, test } from "@playwright/test";

test.use({ launchOptions: { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

const SIZES = { "may-tinh": { width: 1280, height: 900 }, "dien-thoai": { width: 390, height: 844 } };

for (const [device, viewport] of Object.entries(SIZES)) {
  for (const color of ["D", "R"]) {
    test(`${device} ${color}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(c => {
        localStorage.setItem("cfop-app-solver-settings-v1", JSON.stringify({ crossColor: c }));
        const solve = { createdAt: Date.now(), inputKind: "scramble", inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" };
        localStorage.setItem("cfop-solve-history-v1", JSON.stringify([{ ...solve, id: "target", elapsedMs: 12_340, input: "R2 U F' L D2 B R U2 F2 D' L2 B2" }]));
      }, color);
      await page.goto("/history");
      await page.getByRole("region", { name: /Danh sách lượt giải/ }).getByRole("button", { name: /^12\.34/ }).click();
      await page.getByRole("button", { name: "Chỉnh sửa lượt giải" }).first().click();
      const dialog = page.getByRole("dialog", { name: "Chỉnh sửa lượt giải" });
      await expect(dialog).toBeVisible();
      await page.waitForTimeout(6000);
      await page.screenshot({ path: `shots/${device}-${color}.png` });
    });
  }
}
