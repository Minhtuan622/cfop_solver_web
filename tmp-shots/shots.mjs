import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
const report = [];
const log = line => { console.log(line); report.push(line); };
const now = Date.now();
const day = offset => new Date(now - offset * 86_400_000).toLocaleDateString("sv-SE");

const cubes = [
  { id: "weilong1", name: "WeiLong WRM V11", puzzle: "333", createdAt: 1, updatedAt: 1, logs: [{ id: "l1", kind: "lube", day: day(6), note: "DNM-37" }, { id: "l2", kind: "tension", day: day(12), note: "" }] },
  { id: "rs3mv500", name: "RS3M V5", puzzle: "333", createdAt: 2, updatedAt: 2, logs: [] },
  { id: "meilong2", name: "MeiLong 2x2", puzzle: "222", createdAt: 3, updatedAt: 3, logs: [{ id: "l3", kind: "lube", day: day(0), note: "" }] },
];
const solve = (index, cubeId, eventId, base) => ({
  id: `s${index}`, createdAt: now - index * 3_600_000, elapsedMs: base + ((index * 733) % 2900), inspectionMs: 0,
  input: "R U R' U' F2 D L2", inputKind: "scramble", moves: 0, penalty: "none", solution: "", note: "", tags: [], phaseSplits: [], eventId, cubeId,
});
const history = [
  ...Array.from({ length: 40 }, (_, i) => solve(i, "weilong1", "333", 10_500)),
  ...Array.from({ length: 15 }, (_, i) => solve(100 + i, "rs3mv500", "333", 11_800)),
  ...Array.from({ length: 8 }, (_, i) => solve(200 + i, "weilong1", "333oh", 19_000)),
  ...Array.from({ length: 6 }, (_, i) => solve(300 + i, "meilong2", "222", 3_200)),
];

for (const [name, viewport, extra] of [["may-tinh", { width: 1366, height: 860 }, {}], ["dien-thoai", { width: 390, height: 844 }, { isMobile: true, hasTouch: true }]]) {
  const context = await browser.newContext({ viewport, ...extra, serviceWorkers: "block", locale: "vi-VN" });
  await context.addInitScript(([cubes, history]) => {
    if (localStorage.getItem("seeded")) return;
    localStorage.setItem("seeded", "1");
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-timer-inspection", "off");
    localStorage.setItem("cfop-cubes-v1", JSON.stringify(cubes));
    localStorage.setItem("cfop-active-cube-333", "weilong1");
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(history));
  }, [cubes, history]);
  const page = await context.newPage();
  page.on("pageerror", error => log(`${name}: lỗi trang ${error.message}`));
  const shot = async (file, options = {}) => { await page.waitForTimeout(700); await page.screenshot({ path: `shots/${name}-${file}.png`, ...options }); };
  try {
    await page.goto("http://127.0.0.1:4173/cubes");
    await page.getByRole("heading", { name: "WeiLong WRM V11" }).waitFor({ timeout: 60_000 });
    await shot("so-khoi", { fullPage: true });
    await page.getByRole("button", { name: "Ghi bảo dưỡng" }).first().click();
    await shot("ghi-bao-duong");
    await page.keyboard.press("Escape");
    await page.goto("http://127.0.0.1:4173/timer");
    await page.getByRole("button", { name: "Tùy chọn", exact: true }).waitFor({ timeout: 60_000 });
    await shot("bam-gio");
    await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
    await shot("tuy-chon");
    await page.getByRole("dialog").getByText("Thêm khối").scrollIntoViewIfNeeded();
    await shot("tuy-chon-khoi");
    await page.keyboard.press("Escape");
    if (name === "may-tinh") {
      await page.keyboard.down("Space");
      await page.waitForTimeout(700);
      await page.keyboard.up("Space");
      await page.waitForTimeout(900);
      await page.keyboard.press("Space");
      await page.waitForTimeout(700);
      log(`lượt vừa giải ghi khối: ${await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1"))[0].cubeId)}`);
    }
    log(`${name}: tràn ngang ${await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)}px`);
  } catch (error) {
    log(`${name}: không chụp được: ${error.message.split("\n")[0]}`);
    await page.screenshot({ path: `shots/${name}-loi.png` });
  }
  await context.close();
}
writeFileSync("shots/report.txt", report.join("\n") + "\n");
await browser.close();
