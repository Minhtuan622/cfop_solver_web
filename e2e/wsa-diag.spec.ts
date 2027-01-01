import { test } from "@playwright/test";
import { wsaFixture } from "./helpers/wsaFixture";

test("DIAG /wca en 390 200%", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await wsaFixture(page, { signedIn: false, language: "en" });
  await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = "200%"; }));
  await page.goto("/wca");
  const span = page.getByText(/^\d+ competitions?$/).first();
  await span.waitFor({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  console.log("QA|DIAG|" + JSON.stringify(await span.evaluate(node => {
    const out: unknown[] = [];
    for (let at: Element | null = node; at && at !== document.body; at = at.parentElement) {
      const box = at.getBoundingClientRect(); const s = getComputedStyle(at);
      out.push([at.tagName, String(at.getAttribute("class")).slice(0, 70), Math.round(box.left), Math.round(box.right), s.display, s.overflowX]);
    }
    return out;
  })));
  await page.screenshot({ path: "qa-out/shots/diag-wca.jpg", type: "jpeg", quality: 45 });
});
