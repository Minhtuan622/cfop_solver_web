import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
mkdirSync("shots", { recursive: true });

// Dữ liệu mẫu: giải giả, không phải số thật của WCA.
const info = {
  id: "DemoOpen2027", name: "Giải mẫu Hà Nội 2027", shortName: "Giải mẫu 2027",
  startDate: "2027-01-02", endDate: "2027-01-03", city: "Hà Nội", countryIso2: "VN",
  venue: "Địa điểm mẫu", venueAddress: null, venueDetails: null, latitude: null, longitude: null,
  eventIds: ["333", "222", "333oh", "pyram"], mainEventId: "333",
  registrationOpen: null, registrationClose: null, announcedAt: null, cancelledAt: null, resultsPostedAt: null,
  competitorLimit: 120, entryFee: null, guestsEnabled: null, guestsPerRegistrationLimit: null, guestsEntryFee: null,
  eventsPerRegistrationLimit: null, onTheSpotRegistration: null, onTheSpotEntryFee: null, refundPolicyPercent: null,
  refundPolicyLimitDate: null, eventChangeDeadlineDate: null, waitingListDeadlineDate: null, qualificationResults: null,
  spotsLeft: null, waitingListCount: null, registrationFull: null, numberOfBookmarks: null, scoretakingSoftware: null,
  seriesIds: [], information: null, extraRegistrationRequirements: null, externalRegistrationPage: null, website: null,
  wcaUrl: "https://www.worldcubeassociation.org/competitions/DemoOpen2027",
  liveUrl: "https://live.worldcubeassociation.org/link/competitions/DemoOpen2027",
  delegates: [], organizers: [],
};
const round = (eventId, cutoff, limit) => ({
  id: `${eventId}-r1`, eventId, round: 1, format: "a", timeLimitCentiseconds: limit, timeLimitCumulative: false,
  cutoff: cutoff ? { attempts: 2, centiseconds: cutoff } : null, advancement: null, scrambleSetCount: 1,
});
const psych = eventId => ({
  eventId, sortBy: "average",
  rows: Array.from({ length: 80 }, (_, index) => ({
    pos: index + 1, name: `Thí sinh mẫu ${index + 1}`, wcaId: null, countryIso2: "VN",
    single: { best: 550 + index * 18, rank: null }, average: { best: 700 + index * 22, rank: null },
  })),
});
const profile = {
  wcaId: "2025DEMO01", name: "Cuber mẫu", countryName: "Vietnam", countryIso2: "VN", avatarUrl: null, profileUrl: "",
  competitionCount: 3, totalSolves: 60, medals: { gold: 0, silver: 0, bronze: 0, total: 0 },
  records: { national: 0, continental: 0, world: 0, total: 0 },
  personalRecords: [{ eventId: "333", singleCentiseconds: 1065, averageCentiseconds: 1352, single: {}, average: {} }],
};
const mocks = {
  "wca.competitionInfo": () => info,
  "wca.competitionRounds": () => [round("333", 1500, 6000), round("222", null, 3000), round("333oh", 3000, 12000), round("pyram", null, 6000)],
  "wca.psychSheet": input => psych(input.eventId),
  "wca.competitionSchedule": () => ({ timezone: "Asia/Ho_Chi_Minh", activities: [] }),
  "cfopAccount.wca.profile": () => profile,
  "cfopAccount.wca.competitionDetail": () => ({ competition: info, schedule: [], rounds: [], registrations: null, registeredEventIds: ["333", "222"], results: [] }),
};

async function answer(route) {
  const url = new URL(route.request().url());
  const names = url.pathname.split("/api/trpc/")[1].split(",");
  if (route.request().method() !== "GET" || !names.some(name => mocks[name])) return route.continue();
  const inputs = JSON.parse(url.searchParams.get("input") ?? "{}");
  const body = [];
  for (const [index, name] of names.entries()) {
    if (mocks[name]) {
      body.push({ result: { data: { json: mocks[name](inputs[index]?.json ?? {}) } } });
      continue;
    }
    const single = new URL(`${BASE}/api/trpc/${name}`);
    single.searchParams.set("batch", "1");
    single.searchParams.set("input", JSON.stringify(inputs[index] ? { 0: inputs[index] } : {}));
    const response = await route.fetch({ url: single.toString() });
    body.push((await response.json())[0]);
  }
  await route.fulfill({ contentType: "application/json", body: JSON.stringify(body) });
}

const solves = [];
for (let index = 0; index < 60; index += 1) {
  const wave = ((index * 37) % 23) / 23;
  solves.push({ id: `s${index}`, createdAt: Date.now() - index * 3_600_000, elapsedMs: 11_200 + Math.round(wave * 4200), eventId: "333", penalty: index % 29 === 7 ? "+2" : "none", inspectionMs: 0, input: "R U", inputKind: "scramble", moves: 0, solution: "", note: "", tags: [], phaseSplits: [] });
}
for (let index = 0; index < 5; index += 1) solves.push({ ...solves[index], id: `t${index}`, eventId: "222", elapsedMs: 4000 });

const report = [];
const browser = await chromium.launch();
for (const phone of [false, true]) {
  const name = phone ? "dien-thoai" : "may-tinh";
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 900 }, locale: "vi-VN", isMobile: phone, hasTouch: phone, serviceWorkers: "block" });
  await context.addInitScript(history => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-experience-v1", "fast");
    localStorage.setItem("cfop-solve-history-v1", history);
  }, JSON.stringify(solves));
  const page = await context.newPage();
  page.on("pageerror", error => report.push(`${name}: ${error.message}`));
  await page.route("**/api/trpc/**", answer);
  await page.goto(`${BASE}/wca/competitions/DemoOpen2027`, { waitUntil: "networkidle", timeout: 120_000 });
  await page.getByRole("heading", { name: /Giải mẫu/ }).first().waitFor({ timeout: 60_000 });
  await page.getByRole("button", { name: /^Tùy chọn/ }).last().click();
  await page.getByRole("dialog").getByText("Dự đoán", { exact: true }).click();
  await page.getByText("Phá PB single").waitFor({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  if (phone) await page.getByRole("combobox", { name: /Nội dung/ }).evaluate(el => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 140));
  await page.waitForTimeout(800);
  await page.screenshot({ path: `shots/${name}.jpg`, type: "jpeg", quality: 85 });
  report.push(`${name}: ${(await page.locator("main").innerText()).slice(0, 900)}`);
  await page.getByRole("combobox", { name: /Nội dung/ }).click();
  await page.getByRole("option", { name: /2×2/ }).click();
  await page.getByText("Chưa đủ lượt để đoán").waitFor();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `shots/${name}-thieu-luot.jpg`, type: "jpeg", quality: 85 });
  await context.close();
}
await browser.close();
writeFileSync("shots/report.txt", report.join("\n\n"));
