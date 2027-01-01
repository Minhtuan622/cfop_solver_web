import { test } from "@playwright/test";
import { wsaFixture } from "./helpers/wsaFixture";

test("DIAG đang tải ở cài đặt", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => { localStorage.setItem("cfop-season-decor", "off"); document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = "200%"; }); });
  await wsaFixture(page, { signedIn: true });
  for (const path of ["/settings?group=appearance", "/settings?group=account"]) {
    await page.goto(path);
    await page.locator("main h1").first().waitFor();
    await page.waitForTimeout(8000);
    console.log("DIAG", path, JSON.stringify(await page.getByRole("main").getByText(/^Đang tải/).evaluateAll(nodes => nodes.map(node => {
      const chain: string[] = [];
      for (let at: Element | null = node; at && at.tagName !== "MAIN"; at = at.parentElement) chain.push(`${at.tagName}#${at.id}.${String(at.getAttribute("class")).slice(0, 40)} ${at.getAttribute("role") ?? ""} ${at.hasAttribute("hidden") ? "hidden" : ""}`);
      return { html: node.outerHTML.slice(0, 200), visible: (node as HTMLElement).checkVisibility(), chain };
    }))));
  }
});
