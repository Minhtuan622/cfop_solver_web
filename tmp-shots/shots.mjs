import { chromium, devices } from "@playwright/test";

const BASE = "http://127.0.0.1:3000";
const browser = await chromium.launch();

async function open(options) {
  const context = await browser.newContext({ serviceWorkers: "block", locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh", ...options });
  await context.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
  const page = await context.newPage();
  page.on("pageerror", error => console.log(`pageerror: ${error.message}`));
  return { context, page };
}

async function call(page, name, json) {
  const result = await page.evaluate(async ([name, json]) => {
    const response = await fetch(`/api/trpc/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ json }) });
    return { status: response.status, body: await response.json() };
  }, [name, json]);
  if (result.status !== 200) throw new Error(`${name}: ${result.status} ${JSON.stringify(result.body).slice(0, 300)}`);
  return result.body.result.data.json;
}

async function query(page, name, json) {
  return page.evaluate(async ([name, json]) => {
    const response = await fetch(`/api/trpc/${name}?input=${encodeURIComponent(JSON.stringify({ json }))}`);
    return (await response.json()).result?.data?.json;
  }, [name, json]);
}

const shot = async (page, name) => {
  await page.waitForTimeout(900);
  await page.screenshot({ path: `shots/${name}.png` });
};

async function step(name, run) {
  try {
    await run();
    console.log(`ok ${name}`);
  } catch (error) {
    console.log(`FAIL ${name}: ${error.message.split("\n").slice(0, 3).join(" | ")}`);
  }
}

const account = { email: "clb@example.test", password: "mat-khau-thu-123456" };
const setup = await open({ viewport: { width: 1366, height: 900 } });
await setup.page.goto(`${BASE}/about`, { waitUntil: "domcontentloaded" });
await call(setup.page, "cfopAccount.register", { ...account, displayName: "Minh Anh" });
const { id: groupId } = await call(setup.page, "groups.create", { name: "CLB Rubik Quận 1", description: "Tập tối thứ Bảy.", joinPolicy: "open" });
const { id: compId } = await call(setup.page, "groupComps.create", {
  groupId,
  name: "Giải CLB tháng 12",
  heldOn: "2026-12-27",
  events: [{ eventId: "333", format: "ao5" }, { eventId: "222", format: "ao5" }, { eventId: "333bf", format: "bo3" }, { eventId: "666", format: "mo3" }],
});
await call(setup.page, "groupComps.addCompetitors", { compId, names: ["Nguyễn Hoàng Long", "Trần Bảo Ngọc", "Lê Gia Huy", "Phạm Thu Hà", "Đỗ Đức Mạnh", "Vũ Khánh Linh"] });
const comp = await query(setup.page, "groupComps.get", { compId });
const t = (ms, penalty = "none") => ({ ms, penalty });
const dnf = t(0, "DNF");
const times = [
  [t(12340), t(11020), t(13890), t(10950), t(12010)],
  [t(14210), t(13050, "+2"), t(12980), dnf, t(13760)],
  [t(9870), t(11230), t(10450), t(10980), t(10110)],
  [t(21050), dnf, t(19980), dnf, t(22400)],
  [t(16500), t(15880), null, null, null],
];
for (const [index, attempts] of times.entries())
  await call(setup.page, "groupComps.saveResult", { competitorId: comp.competitors[index].id, eventId: "333", attempts });

const compUrl = `${BASE}/community/g/${groupId}/comps/${compId}`;
const sizes = [
  ["may-tinh", { viewport: { width: 1366, height: 900 } }],
  ["dien-thoai", { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } }],
];
for (const [label, options] of sizes) {
  const { context, page } = await open(options);
  await page.goto(`${BASE}/about`, { waitUntil: "domcontentloaded" });
  await call(page, "cfopAccount.login", account);
  await step(`${label} nhom`, async () => {
    await page.goto(`${BASE}/community/g/${groupId}?tab=comps`);
    await page.getByText("Giải CLB tháng 12").waitFor({ timeout: 90000 });
    await shot(page, `${label}-nhom`);
  });
  await step(`${label} giai`, async () => {
    await page.getByRole("link", { name: /Giải CLB tháng 12/ }).click();
    await page.getByRole("heading", { name: "Giải CLB tháng 12" }).waitFor({ timeout: 90000 });
    await page.getByText("Lê Gia Huy").waitFor();
    await shot(page, `${label}-xep-hang`);
  });
  await step(`${label} nhap gio`, async () => {
    const name = label === "may-tinh" ? "Vũ Khánh Linh" : "Đỗ Đức Mạnh";
    await page.getByRole("button", { name: new RegExp(name) }).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    for (const [index, value] of ["1532", "1601", "1488", "1555", "1702"].entries()) await dialog.getByLabel(`Lượt ${index + 1}`, { exact: true }).fill(value);
    await shot(page, `${label}-nhap-gio`);
    const next = dialog.getByRole("button", { name: "Lưu, người tiếp" });
    if (await next.count()) await next.click();
    else await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
    await page.waitForTimeout(1500);
    await shot(page, `${label}-sau-khi-luu`);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    console.log((await page.locator("ol").first().innerText()).replace(/\n+/g, " | "));
  });
  await step(`${label} them nguoi`, async () => {
    await page.getByRole("button", { name: "Thêm người thi" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Lấy tên thành viên nhóm" }).click();
    await shot(page, `${label}-them-nguoi`);
    await page.keyboard.press("Escape");
  });
  await step(`${label} sua giai`, async () => {
    await page.getByRole("button", { name: "Tùy chọn giải" }).click();
    await page.getByRole("menuitem", { name: "Sửa giải" }).click();
    await page.getByRole("dialog").waitFor();
    await shot(page, `${label}-sua-giai`);
    await page.keyboard.press("Escape");
  });
  await context.close();
}

const guest = await open({ viewport: { width: 1366, height: 900 } });
await step("khach", async () => {
  await guest.page.goto(compUrl);
  await guest.page.getByText("Lê Gia Huy").waitFor({ timeout: 90000 });
  if (await guest.page.getByRole("button", { name: "Thêm người thi" }).count()) throw new Error("guest sees manager button");
  await shot(guest.page, "khach");
});

await browser.close();
