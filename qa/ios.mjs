// iOS Simulator (giả lập): Safari thật của iOS và app Capacitor dựng cho simulator, điều khiển bằng Appium XCUITest.
import { remote } from "webdriverio";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
const [, , MODE = "safari", DEVICE = "iPhone 16 Pro", UDID] = process.argv;
const OUT = "qa/out"; mkdirSync(OUT, { recursive: true });
const TAG = `ios-${MODE}-${DEVICE.replace(/\W+/g, "-")}`;
const note = s => { console.log(s); appendFileSync(`${OUT}/${TAG}.md`, s + "\n"); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const APP = "com.minhtuan622.cubivance";
const d = await remote({ hostname: "127.0.0.1", port: 4723, logLevel: "error", connectionRetryTimeout: 900_000, capabilities: { platformName: "iOS", "appium:automationName": "XCUITest", "appium:udid": UDID, "appium:deviceName": DEVICE, "appium:noReset": true, "appium:usePrebuiltWDA": false, "appium:wdaLaunchTimeout": 600_000, "appium:wdaConnectionTimeout": 600_000, "appium:newCommandTimeout": 600, "appium:connectHardwareKeyboard": false, "appium:forceSimulatorSoftwareKeyboardPresence": true, "appium:webviewConnectTimeout": 60_000, "appium:nativeWebTap": true, ...(MODE === "safari" ? { browserName: "Safari", "appium:safariInitialUrl": "http://localhost:4173/" } : { "appium:bundleId": APP, "appium:additionalWebviewBundleIds": ["*"], "appium:webviewConnectRetries": 8 }) } });
let n = 0;
const shot = async name => writeFileSync(`${OUT}/${TAG}-${String(++n).padStart(2, "0")}-${name}.png`, Buffer.from(await d.takeScreenshot(), "base64"));
const step = async (name, fn) => { try { const r = await fn(); note(`- ${name}: ${typeof r === "string" ? r : JSON.stringify(r)}`); return r; } catch (e) { note(`- ${name}: [LỖI] ${String(e).split("\n")[0].slice(0, 220)}`); await shot("loi").catch(() => 0); await web().catch(() => 0); } };
const js = (f, ...a) => d.execute(f, ...a);
const web = async () => { for (let i = 0; i < 12; i++) { const c = (await d.getContexts()).map(x => typeof x === "string" ? x : x.id).filter(x => x.startsWith("WEBVIEW")); if (c.length) { await d.switchContext(c.at(-1)); return c.at(-1); } await sleep(2500); } throw new Error("không thấy webview"); };
const native = () => d.switchContext("NATIVE_APP");
const ORIGIN = MODE === "safari" ? "http://localhost:4173" : "capacitor://localhost";
const boot = async (to, ls = {}) => { if (MODE === "safari") await d.url(`${ORIGIN}/api/__qa/boot?to=${encodeURIComponent(to)}&ls=${encodeURIComponent(JSON.stringify({ "cfop-language": "vi", "cfop-theme": "light", ...ls }))}`); else await js((to, ls) => { for (const k in ls) localStorage.setItem(k, ls[k]); location.href = to; }, to, { "cfop-language": "vi", ...ls }); await sleep(3500); };
const geo = () => js(() => { const p = document.createElement("div"); p.style.cssText = "position:fixed;top:env(safe-area-inset-top);bottom:env(safe-area-inset-bottom);left:env(safe-area-inset-left);right:env(safe-area-inset-right);visibility:hidden"; document.body.append(p); const r = p.getBoundingClientRect(); p.remove(); return { w: innerWidth, h: innerHeight, vvh: Math.round(visualViewport.height), top: Math.round(visualViewport.offsetTop), dpr: devicePixelRatio, inset: [r.top, innerWidth - r.right, innerHeight - r.bottom, r.left].map(Math.round), scrollW: document.documentElement.scrollWidth, kb: getComputedStyle(document.documentElement).getPropertyValue("--kb-inset"), dkb: document.documentElement.dataset.kb ?? "", path: location.pathname + location.search }; });
// Nút/ô nhìn thấy trong khung nhưng lấn vào vùng tai thỏ, thanh home hay tràn bề ngang.
const unsafe = () => js(() => { const p = document.createElement("div"); p.style.cssText = "position:fixed;top:env(safe-area-inset-top);bottom:env(safe-area-inset-bottom);left:env(safe-area-inset-left);right:env(safe-area-inset-right);visibility:hidden"; document.body.append(p); const s = p.getBoundingClientRect(); p.remove(); const bad = []; for (const e of document.querySelectorAll("button,a,input,textarea,h1")) { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= innerHeight) continue; const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (!hit || !(e.contains(hit) || hit.contains(e))) continue; let scroller = false; for (let q = e.parentElement; q; q = q.parentElement) if (/auto|scroll/.test(getComputedStyle(q).overflowX)) scroller = true; let fixed = false; for (let q = e; q; q = q.parentElement) if (/fixed|sticky/.test(getComputedStyle(q).position)) fixed = true; const side = r.left < s.left - 1 || r.right > s.right + 1; const vert = fixed && (r.top < s.top - 1 || r.bottom > s.bottom + 1); if ((side && !scroller) || vert) bad.push(`${(e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 28)} [${[r.left, r.top, r.right, r.bottom].map(Math.round)}]`); } return bad; });
const click = async sel => { const el = await d.$(sel); await el.waitForExist({ timeout: 15000 }); await sleep(500); const r = await d.execute(e => { e.scrollIntoView({ block: "center" }); const b = e.getBoundingClientRect(); return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) }; }, el); await d.action("pointer", { parameters: { pointerType: "touch" } }).move(r).down().pause(60).up().perform(); await sleep(1800); };
await d.setTimeout({ script: 30000 });
await set("user=0"); async function set(q) { await fetch(`http://localhost:4173/api/__qa/set?${q}`); }
const caps = d.capabilities; note(`# iOS Simulator (giả lập) ${MODE}, ${DEVICE}, iOS ${caps.platformVersion ?? caps["appium:platformVersion"]}\n`);
if (MODE === "app") {
  await sleep(4000); await shot("mo-lan-dau");
  if (!(await step("webview", web))) { await nativeApp(); await d.deleteSession(); process.exit(0); }
}
// Không vào được WebView thì điều khiển app hoàn toàn bằng cây trợ năng của iOS, như người dùng chạm.
async function nativeApp() {
  note("\n## App điều khiển qua cây trợ năng iOS");
  const el = async names => { for (const name of names) { const found = await d.$$(`-ios predicate string:(label == "${name}" OR name == "${name}") AND visible == 1`); if (found.length) return found[found.length - 1]; } throw new Error("không thấy " + names.join("/")); };
  const tap = async (...names) => { await (await el(names)).click(); await sleep(2500); };
  const frame = async (...names) => { const e = await el(names); return { ...(await e.getLocation()), ...(await e.getSize()) }; };
  await step("thanh dưới, khung máy", async () => ({ win: await d.getWindowRect(), home: await frame("Home", "Trang chủ") }));
  for (const [name, ...labels] of [["cong-dong", "Community", "Cộng đồng"], ["bam-gio", "Timer", "Bấm giờ"], ["ket-qua", "History", "Kết quả"], ["them", "More", "Thêm"]]) await step(`mở ${name}`, async () => { await tap(...labels); await shot(name); return "được"; });
  await step("đóng bảng Thêm bằng vuốt xuống", async () => { const w = await d.getWindowRect(); await d.execute("mobile: dragFromToForDuration", { duration: 0.1, fromX: w.width / 2, fromY: w.height * 0.35, toX: w.width / 2, toY: w.height * 0.9 }); await sleep(1500); await shot("dong-them"); return "xem ảnh"; });
  await step("bấm giờ bằng chạm giữ thật", async () => { await tap("Timer", "Bấm giờ").catch(() => 0); const w = await d.getWindowRect(); const x = w.width / 2, y = w.height * 0.42; await d.execute("mobile: touchAndHold", { x, y, duration: 1.2 }); await sleep(1500); await shot("app-dang-chay"); await d.execute("mobile: tap", { x, y }); await sleep(2500); await shot("app-da-dung"); return "xem ảnh"; });
  await step("Tùy chọn", async () => { await tap("Options", "Tùy chọn"); await shot("app-tuy-chon"); return "được"; });
  await step("xoay ngang khi bảng mở", async () => { await d.setOrientation("LANDSCAPE"); await sleep(3000); await shot("app-ngang-tuy-chon"); return d.getWindowRect(); });
  await step("về dọc", async () => { await d.setOrientation("PORTRAIT"); await sleep(3000); await shot("app-ve-doc"); return d.getWindowRect(); });
  await step("ra nền rồi quay lại", async () => { await d.execute("mobile: backgroundApp", { seconds: 4 }); await sleep(2000); await shot("app-quay-lai"); return "xem ảnh"; });
  await step("máy đổi sang tối", async () => { await d.execute("mobile: setAppearance", { style: "dark" }); await sleep(2500); await shot("app-may-toi"); return "xem ảnh"; });
  writeFileSync(`${OUT}/${TAG}-tree.xml`, await d.getPageSource());
}
await boot("/"); await step("UA", () => js(() => navigator.userAgent));
await step("trang chủ dọc", geo); await shot("trang-chu");
const PAGES = ["/timer", "/history", "/learn", "/learn/solve", "/community", "/settings", "/rooms", "/play", "/awards?tab=vote", "/wca/live/HCM2026", "/wca"];
for (const p of PAGES) { await boot(p, { "cfop-timer-inspection": "off" }); await step(`dọc ${p}`, async () => ({ ...(await geo()), unsafe: await unsafe() })); await shot(`doc${p.replace(/\W+/g, "-")}`); }
note("\n## Hộp thoại, bàn phím, nhấn giữ");
await boot("/timer", { "cfop-timer-inspection": "off" });
await step("Tùy chọn", async () => { await click('//main//button[@aria-label="Tùy chọn" or @title="Tùy chọn" or normalize-space(.)="Tùy chọn"]'); await shot("tuy-chon"); return { unsafe: await unsafe(), dialog: await js(() => [...document.querySelectorAll("[role=dialog]")].map(e => { const r = e.getBoundingClientRect(); return [r.top, r.bottom, innerHeight].map(Math.round); })) }; });
await step("nhấn giữ đồng hồ không bôi chữ, chạy và dừng", async () => {
  await boot("/timer", { "cfop-timer-inspection": "off" });
  const box = await js(() => { const r = document.querySelector("[role=timer]").getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; });
  const press = ms => d.action("pointer", { parameters: { pointerType: "touch" } }).move(box).down().pause(ms).up().perform();
  await press(1100); await sleep(1200); const run = await js(() => document.body.dataset.timerFocus ?? ""); const sel = await js(() => getSelection().toString()); await shot("dang-chay"); await press(60); await sleep(2500); await shot("da-dung");
  return { run, sel, solves: await js(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length) };
});
const at = async sel => { const r = await js(s => { const e = document.querySelector(s); e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, sel); return r; };
const nativePress = async (sel, ms, dx = 60) => { const pt = await nativePoint(sel, dx); await sleep(300); const ctx = await d.getContext(); await native(); await d.execute("mobile: touchAndHold", { ...pt, duration: ms / 1000 }); await d.switchContext(ctx); };
async function nativePoint(sel, dx) { const r = await at(sel); const g = await js(() => ({ sw: screen.width, ih: innerHeight, iw: innerWidth })); const ctx = await d.getContext(); await native(); const wv = (await d.$$("-ios class chain:**/XCUIElementTypeWebView"))[0]; const loc = await wv.getLocation(), size = await wv.getSize(); await d.switchContext(ctx); const safeTop = MODE === "safari" ? await topOffset(loc) : loc.y; return { x: loc.x + r.x + dx, y: safeTop + r.y + Math.min(12, r.h / 2) }; }
async function topOffset(loc) { const ctx = await d.getContext(); await native(); let y = loc.y; try { const bar = await d.$("-ios predicate string:name == 'TopBrowserBar' OR name == 'BrowserToolbar'"); if (await bar.isExisting()) y = Math.max(y, 0); } catch {} await d.switchContext(ctx); return y; }
await boot("/privacy");
await step("nhấn giữ thật (XCUITest) chọn chữ ở văn bản dài", async () => { await nativePress("#main-content p", 1200); await sleep(1500); await shot("chon-chu-van-ban"); return js(() => getSelection().toString()); });
await boot("/timer", { "cfop-timer-inspection": "off" });
await step("nhấn giữ thật trên đồng hồ", async () => { await nativePress("[role=timer]", 1500, 40); await sleep(1200); await shot("giu-dong-ho"); const r = await js(() => ({ run: document.body.dataset.timerFocus ?? "", sel: getSelection().toString() })); return r; });
await set("user=1"); await boot("/community/chat/10");
await step("bàn phím ở khung chat", async () => { await click("#main-content textarea"); await sleep(1500); await shot("chat-ban-phim"); const shown = await d.isKeyboardShown().catch(e => String(e).slice(0, 60)); return { shown, geo: await geo(), box: await js(() => { const r = document.querySelector("#main-content textarea").getBoundingClientRect(); return [r.top, r.bottom].map(Math.round); }) }; });
await step("gõ tiếng Việt", async () => { const el = await d.$("#main-content textarea"); await el.addValue("chào bạn"); await sleep(800); await shot("chat-da-go"); return el.getValue(); });
await boot("/report-bug");
await step("bàn phím ở ô nhiều dòng", async () => { await click("#main-content textarea"); await sleep(1500); await shot("bao-loi-ban-phim"); return { geo: await geo(), box: await js(() => { const r = document.querySelector("#main-content textarea").getBoundingClientRect(); return [r.top, r.bottom].map(Math.round); }) }; });
await step("ẩn bàn phím, thanh dưới trở lại", async () => { await js(() => document.activeElement.blur()); await sleep(1500); await shot("an-ban-phim"); return geo(); });
note("\n## Xoay ngang"); await set("user=0");
await step("xoay", async () => { await d.setOrientation("LANDSCAPE"); await sleep(3000); if (MODE === "app") await web(); return geo(); });
for (const p of ["/", ...PAGES]) { await boot(p, { "cfop-timer-inspection": "off" }); await step(`ngang ${p}`, async () => ({ ...(await geo()), unsafe: await unsafe() })); await shot(`ngang${p.replace(/\W+/g, "-") || "-"}`); }
await boot("/timer"); await step("Tùy chọn khi ngang", async () => { await click('//main//button[@aria-label="Tùy chọn" or @title="Tùy chọn" or normalize-space(.)="Tùy chọn"]'); await shot("ngang-tuy-chon"); return unsafe(); });
await step("xoay về dọc khi hộp còn mở", async () => { await d.setOrientation("PORTRAIT"); await sleep(3000); await shot("ve-doc"); return { ...(await geo()), unsafe: await unsafe() }; });
await boot("/", { "cfop-theme": "dark" }); await shot("toi");
await d.deleteSession(); process.exit(0);
