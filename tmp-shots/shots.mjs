import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { chromium } from "@playwright/test";

const SETS = ["zbll-1lll","cfop","roux-cmll","roux-lse","bld","222-cll","222-pbl","222-eg1","222-eg2","pyra-l4e","pyra-ll","skewb-int","skewb-adv","sq1-cs","sq1-cp","sq1-csp","sq1-eo","sq1-ep","sq1-obl","444-parity","555-l2e","fto-l3t","fto-2look"];
const browser = await chromium.launch();
const report = [];
const log = line => { console.log(line); report.push(line); };

// Trạng thái của từng khung hình: ok, mark (hình thế chỗ), empty (trống), broken (ảnh không tải).
const inspect = (page, selector) => page.locator(selector).evaluateAll(async boxes => {
  const out = [];
  for (const box of boxes) {
    const card = box.closest("button") ?? box.parentElement.parentElement;
    const name = (card.querySelector("strong")?.textContent ?? "").trim();
    const img = box.querySelector("img");
    if (img) {
      img.loading = "eager";
      await img.decode().catch(() => {});
      let key = img.src;
      if (!key.startsWith("data:")) key = await fetch(key).then(r => r.ok ? r.text() : "HTTP " + r.status);
      out.push({ name, state: img.naturalWidth > 0 ? "ok" : "broken", key, src: img.src.slice(0, 120) });
      continue;
    }
    const svg = box.querySelector("svg");
    if (!svg) out.push({ name, state: "empty", key: "" });
    else if (svg.getAttribute("aria-hidden") === "true") out.push({ name, state: "mark", key: "" });
    else out.push({ name, state: "ok", key: svg.innerHTML });
  }
  return out;
});

const TILE = "main button > span.max-w-24";
const CARD = "main div.w-20.shrink-0";

for (const id of SETS) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: "dark", serviceWorkers: "block" });
  await context.addInitScript(() => localStorage.setItem("cfop-language", "en"));
  const page = await context.newPage();
  page.on("pageerror", error => log(`${id}: lỗi trang ${error.message}`));
  try {
    await page.goto(`http://127.0.0.1:4173/learn/catalog?set=${id}`);
    await page.locator(`${TILE}, ${CARD}`).first().waitFor({ timeout: 90000 });
    await page.waitForTimeout(3000);
    const tiles = await inspect(page, TILE);
    await page.screenshot({ path: `shots/${id}.jpg`, type: "jpeg", quality: 70 });
    const badTiles = tiles.filter(t => t.state !== "ok");
    const cases = [];
    if (!tiles.length) cases.push(...(await inspect(page, CARD)).map(c => ({ ...c, group: "" })));
    for (let index = 0; index < tiles.length; index += 1) {
      const group = tiles[index].name;
      await page.locator(TILE).nth(index).click();
      await page.locator(CARD).first().waitFor({ timeout: 30000 });
      await page.waitForTimeout(800);
      cases.push(...(await inspect(page, CARD)).map(c => ({ ...c, group })));
      if (index === 0) await page.screenshot({ path: `shots/${id}-nhom-dau.jpg`, type: "jpeg", quality: 70 });
      await page.getByRole("button", { name: "All groups" }).click();
      await page.locator(TILE).first().waitFor({ timeout: 30000 });
    }
    const badCases = cases.filter(c => c.state !== "ok");
    const seen = new Map();
    for (const c of cases.filter(c => c.state === "ok")) {
      const hash = createHash("sha1").update(c.key).digest("hex");
      seen.set(hash, [...(seen.get(hash) ?? []), c.name]);
    }
    const twins = [...seen.values()].filter(names => names.length > 1);
    log(`${id}: ${tiles.length} ô nhóm (${badTiles.length} hỏng), ${cases.length} case (${badCases.length} hỏng), ${twins.length} nhóm hình trùng nhau`);
    for (const t of badTiles) log(`  ô ${t.name}: ${t.state} ${t.src ?? ""}`);
    for (const c of badCases.slice(0, 15)) log(`  case ${c.name}: ${c.state} ${c.src ?? ""}`);
    for (const names of twins.slice(0, 40)) log(`  trùng: ${names.join(" | ")}`);
  } catch (error) {
    log(`${id}: không kiểm được: ${error.message.split("\n")[0]}`);
    await page.screenshot({ path: `shots/${id}-loi.jpg`, type: "jpeg", quality: 60 });
  }
  await context.close();
}
writeFileSync("shots/report.txt", report.join("\n") + "\n");
await browser.close();
