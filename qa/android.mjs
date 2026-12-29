// Giả lập Android (emulator, không phải máy thật): Chrome thật và APK debug, điều khiển bằng adb + Playwright Android.
import { _android } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
const OUT = "qa/out"; mkdirSync(OUT, { recursive: true });
const PKG = "com.minhtuan622.cubivance";
const MODE = process.argv[2] ?? "app"; // app | chrome | talkback
const REPORT = `${OUT}/android-${MODE}.md`;
const adb = (...a) => { try { return execFileSync("adb", a, { encoding: "utf8", maxBuffer: 1 << 28 }).trim(); } catch (e) { return `ERR ${String(e.stderr || e).slice(0, 200)}`; } };
const sh = c => adb("shell", c);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let n = 0;
const shot = name => { const f = `${OUT}/android-${MODE}-${String(++n).padStart(2, "0")}-${name}.png`; writeFileSync(f, execFileSync("adb", ["exec-out", "screencap", "-p"], { maxBuffer: 1 << 28 })); };
const note = s => { console.log(s); appendFileSync(REPORT, s + "\n"); };
const step = async (name, fn) => { try { const r = await fn(); note(`- ${name}: ${typeof r === "string" ? r : JSON.stringify(r)}`); return r; } catch (e) { note(`- ${name}: [LỖI] ${String(e).split("\n")[0]}`); try { shot(`loi-${name.replace(/[^\w]+/g, "-").slice(0, 30)}`); } catch {} } };
const back = async () => { sh("input keyevent 4"); await sleep(1500); };
const focusApp = () => (sh("dumpsys window | grep -E mCurrentFocus") || "").replace(/.*\{|\}.*/g, "");
const ime = () => /mInputShown=true/.test(sh("dumpsys input_method"));
const rotate = async v => { sh("settings put system accelerometer_rotation 0"); sh(`settings put system user_rotation ${v}`); await sleep(3000); };
const set = q => fetch(`http://localhost:4173/__qa/set?${q}`);
sh("settings put global window_animation_scale 0"); sh("settings put system screen_off_timeout 1800000"); sh("wm dismiss-keyguard");
adb("reverse", "tcp:4173", "tcp:4173");
note(`# Android giả lập (${MODE})\n\nAPI ${sh("getprop ro.build.version.sdk")}, ${sh("getprop ro.product.model")}, ${sh("wm size")}, ${sh("wm density")}, Chrome ${sh("dumpsys package com.android.chrome | grep versionName | head -1").trim()}, WebView ${sh("dumpsys webviewupdate | grep 'Current WebView'").trim()}`);
const [device] = await _android.devices(); device.setDefaultTimeout(45_000);
const geometry = page => page.evaluate(() => {
  const cs = getComputedStyle(document.documentElement); const probe = document.createElement("div"); probe.style.cssText = "position:fixed;top:env(safe-area-inset-top);bottom:env(safe-area-inset-bottom);left:env(safe-area-inset-left);right:env(safe-area-inset-right);visibility:hidden"; document.body.append(probe); const r = probe.getBoundingClientRect(); probe.remove();
  return { w: innerWidth, h: innerHeight, vvh: Math.round(visualViewport.height), dpr: devicePixelRatio, inset: [Math.round(r.top), Math.round(innerWidth - r.right), Math.round(innerHeight - r.bottom), Math.round(r.left)], cap: ["top", "bottom", "left", "right"].map(s => cs.getPropertyValue(`--safe-area-inset-${s}`)).join("|"), scrollW: document.documentElement.scrollWidth, kb: cs.getPropertyValue("--kb-inset"), path: location.pathname + location.search };
});
const dialogs = page => page.evaluate(() => [...document.querySelectorAll('[role=dialog],[role=alertdialog],[role=menu],[role=listbox]')].map(e => `${e.getAttribute("role")}:${(e.getAttribute("aria-label") ?? document.getElementById(e.getAttribute("aria-labelledby"))?.textContent ?? "").slice(0, 40)}`));
const route = (page, p) => page.evaluate(to => { history.pushState(null, "", to); }, p).then(() => sleep(2500));
const tapEl = async (page, loc) => { const b = await loc.boundingBox(); const g = await page.evaluate(() => devicePixelRatio); const top = await webTop(page); sh(`input tap ${Math.round((b.x + b.width / 2) * g)} ${Math.round((b.y + b.height / 2) * g + top)}`); await sleep(1500); };
async function webTop(page) { if (MODE !== "chrome") return 0; return page.evaluate(() => Math.round((screen.height - innerHeight) * devicePixelRatio)).then(v => Math.min(v, 260)); }
const clipped = page => page.evaluate(() => { const bad = []; for (const e of document.querySelectorAll("button,a,input,textarea,[role=button]")) { const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight || getComputedStyle(e).visibility === "hidden") continue; if (r.right > innerWidth + 1 || r.left < -1) { let p = e.parentElement, s = false; while (p) { if (/auto|scroll/.test(getComputedStyle(p).overflowX)) s = true; p = p.parentElement; } if (!s) bad.push((e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 30)); } } return bad; });

async function common(page) {
  await step("kích thước dọc", () => geometry(page)); shot("trang-chu-doc");
  for (const p of ["/timer", "/history", "/learn", "/community", "/settings", "/rooms", "/play", "/learn/solve", "/awards?tab=vote", "/wca"]) { await route(page, p); await step(`nút lọt ra ngoài bề ngang ở ${p}`, () => clipped(page)); shot(`doc${p.replace(/\W+/g, "-")}`); }
}
if (MODE === "app") {
  await set("user=0"); sh(`pm clear ${PKG}`); 
  await step("mở lần đầu", async () => { const t = sh(`am start -W -n ${PKG}/.MainActivity`); await sleep(9000); return t.match(/TotalTime: \d+/)?.[0] ?? t; });
  shot("mo-lan-dau");
  let view = await device.webView({ pkg: PKG }); let page = await view.page();
  await step("cửa sổ đang ở trên", focusApp);
  await step("ngôn ngữ và giao diện", () => page.evaluate(() => [document.documentElement.lang, document.documentElement.dataset.theme, "CloseWatcher" in window].join(" ")));
  await page.evaluate(() => { localStorage.setItem("cfop-language", "vi"); localStorage.setItem("cfop-theme", "light"); location.reload(); }); await sleep(6000);
  await common(page);
  note("\n## Nút Back");
  await page.evaluate(() => location.replace("/")); await sleep(4000);
  await route(page, "/timer"); await route(page, "/settings");
  await step("Back từ Cài đặt", async () => { await back(); return (await geometry(page)).path; });
  await step("Back lần nữa", async () => { await back(); return (await geometry(page)).path; });
  await route(page, "/timer");
  await step("mở Tùy chọn", async () => { await tapEl(page, page.getByRole("button", { name: /Tùy chọn/ }).first()); shot("tuy-chon"); return dialogs(page); });
  await step("Back khi hộp thoại mở (phải đóng hộp, ở lại /timer)", async () => { await back(); const r = { dialogs: await dialogs(page), path: (await geometry(page)).path }; shot("back-trong-hop"); return r; });
  await route(page, "/timer");
  await step("mở bộ chọn khối rồi Back", async () => { const b = page.getByRole("combobox").first(); await tapEl(page, b); const open = await dialogs(page); await back(); return { open, dialogs: await dialogs(page), path: (await geometry(page)).path }; });
  await step("Back khi đồng hồ đang chạy", async () => {
    await page.evaluate(() => { localStorage.setItem("cfop-timer-inspection", "off"); location.assign("/timer"); }); await sleep(5000);
    const t = await page.locator("[role=timer]").first().boundingBox(); const d = await page.evaluate(() => devicePixelRatio); const x = Math.round((t.x + t.width / 2) * d), y = Math.round((t.y + t.height / 2) * d);
    sh(`input swipe ${x} ${y} ${x} ${y} 900`); await sleep(1200); const running = await page.evaluate(() => document.body.dataset.timerFocus ?? ""); shot("dong-ho-chay"); await back();
    return { running, path: (await geometry(page)).path, after: await page.evaluate(() => document.body.dataset.timerFocus ?? ""), solves: await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length) };
  });
  await step("Back ở màn đầu (app phải ra nền hoặc thoát)", async () => { sh(`am force-stop ${PKG}`); sh(`am start -W -n ${PKG}/.MainActivity`); await sleep(7000); const before = focusApp(); await back(); await sleep(1000); shot("back-man-dau"); return { before, after: focusApp() }; });
  sh(`am start -W -n ${PKG}/.MainActivity`); await sleep(5000);
  view = await device.webView({ pkg: PKG }); page = await view.page();
  note("\n## Thanh trạng thái, xoay, bàn phím");
  for (const theme of ["light", "dark"]) {
    await step(`thanh trạng thái khi giao diện ${theme}`, async () => { await page.evaluate(t => { localStorage.setItem("cfop-theme", t); location.assign("/settings"); }, theme); await sleep(5000); shot(`thanh-trang-thai-${theme}`); return sh("dumpsys window | grep -iE 'LIGHT_STATUS|mSystemUiVisibility|appearance=' | head -5"); });
  }
  await step("đổi sáng/tối ngay trong app", async () => { await page.evaluate(() => { document.documentElement.dataset.theme = "light"; }); await sleep(1200); shot("doi-sang-trong-app"); return sh("dumpsys window | grep -iE 'appearance=' | head -3"); });
  await step("chế độ tối của hệ thống, app để giao diện sáng", async () => { sh("cmd uimode night yes"); await sleep(1500); await page.evaluate(() => { localStorage.setItem("cfop-theme", "light"); location.assign("/settings"); }); await sleep(5000); shot("he-thong-toi-app-sang"); sh("cmd uimode night no"); });
  await route(page, "/report-bug");
  await step("bàn phím ở ô nhiều dòng", async () => { await page.locator("#main-content textarea").first().scrollIntoViewIfNeeded(); await tapEl(page, page.locator("#main-content textarea").first()); await sleep(1500); shot("ban-phim"); const r = await page.locator("#main-content textarea").first().boundingBox(); return { ime: ime(), g: await geometry(page), o: r }; });
  await step("Back đóng bàn phím, không rời trang", async () => { await back(); return { ime: ime(), g: await geometry(page) }; });
  await route(page, "/timer");
  await rotate(1); await step("xoay ngang", () => geometry(page)); shot("timer-ngang");
  for (const p of ["/", "/settings", "/rooms", "/play", "/community"]) { await route(page, p); await step(`ngang ${p}`, () => clipped(page)); shot(`ngang${p.replace(/\W+/g, "-")}`); }
  await rotate(3); await step("xoay ngang chiều kia", () => geometry(page)); shot("ngang-3");
  await rotate(0); await step("về dọc", () => geometry(page));
  await step("ra nền rồi quay lại giữ trang", async () => { await route(page, "/history"); sh("input keyevent 3"); await sleep(3000); sh(`am start -n ${PKG}/.MainActivity`); await sleep(2500); return (await geometry(page)).path; });
  await step("cỡ chữ hệ thống 1.3", async () => { sh("settings put system font_scale 1.3"); await sleep(4000); const v = await device.webView({ pkg: PKG }); const p2 = await v.page(); await route(p2, "/timer"); const r = [await clipped(p2), await geometry(p2)]; shot("chu-he-thong-1-3"); sh("settings put system font_scale 1.0"); await sleep(2000); return r; });
  await step("mất mạng rồi mở lại", async () => { sh("cmd connectivity airplane-mode enable"); adb("reverse", "--remove-all"); sh(`am force-stop ${PKG}`); sh(`am start -W -n ${PKG}/.MainActivity`); await sleep(7000); shot("ngoai-tuyen"); const v = await device.webView({ pkg: PKG }); const p2 = await v.page(); await route(p2, "/community"); shot("ngoai-tuyen-cong-dong"); const text = await p2.locator("#main-content").innerText(); sh("cmd connectivity airplane-mode disable"); adb("reverse", "tcp:4173", "tcp:4173"); return text.slice(0, 200); });
}
if (MODE === "chrome") {
  sh("am force-stop com.android.chrome"); adb("shell", "echo 'chrome --disable-fre --no-default-browser-check --no-first-run' > /data/local/tmp/chrome-command-line");
  await set("user=0"); const ctx = await device.launchBrowser(); const page = ctx.pages()[0] ?? await ctx.newPage();
  const boot = (to, ls = {}) => page.goto(`http://localhost:4173/__qa/boot?to=${encodeURIComponent(to)}&ls=${encodeURIComponent(JSON.stringify({ "cfop-language": "vi", "cfop-theme": "light", ...ls }))}`).then(() => sleep(4000));
  await boot("/"); await common(page);
  note("\n## Chrome: Back, bàn phím, nhấn giữ, xoay");
  await boot("/history"); await boot("/timer", { "cfop-timer-inspection": "off" });
  await step("CloseWatcher có", () => page.evaluate(() => "CloseWatcher" in window));
  await step("Back khi hộp Tùy chọn mở", async () => { await page.getByRole("button", { name: /Tùy chọn/ }).first().tap(); await sleep(1500); const open = await dialogs(page); shot("tuy-chon"); await back(); return { open, dialogs: await dialogs(page), path: (await geometry(page)).path }; });
  await step("bấm giờ bằng chạm thật", async () => { const t = await page.locator("[role=timer]").first().boundingBox(); const d = await page.evaluate(() => devicePixelRatio), top = await webTop(page); const x = Math.round((t.x + t.width / 2) * d), y = Math.round((t.y + t.height / 2) * d + top); sh(`input swipe ${x} ${y} ${x} ${y} 900`); await sleep(1500); const run = await page.evaluate(() => document.body.dataset.timerFocus ?? ""); shot("dang-chay"); sh(`input tap ${x} ${y}`); await sleep(2500); shot("da-dung"); return { run, solves: await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length) }; });
  await set("user=1"); await boot("/community/chat/10");
  await step("bàn phím ở khung chat", async () => { const box = page.locator("#main-content textarea").first(); await tapEl(page, box); await sleep(2000); shot("chat-ban-phim"); return { ime: ime(), g: await geometry(page), o: await box.boundingBox(), kb: await page.evaluate(() => document.documentElement.dataset.kb ?? "") }; });
  await step("Back đóng bàn phím", async () => { await back(); return { ime: ime(), path: (await geometry(page)).path }; });
  await boot("/privacy");
  await step("nhấn giữ chọn chữ ở văn bản dài", async () => { const p = await page.locator("#main-content p").nth(2).boundingBox(); const d = await page.evaluate(() => devicePixelRatio), top = await webTop(page); const x = Math.round((p.x + 60) * d), y = Math.round((p.y + 10) * d + top); sh(`input swipe ${x} ${y} ${x} ${y} 1200`); await sleep(1500); shot("chon-chu"); return page.evaluate(() => getSelection().toString()); });
  await boot("/timer"); await rotate(1); await step("ngang", () => geometry(page)); shot("ngang-timer");
  for (const p of ["/", "/rooms", "/settings", "/learn/solve"]) { await boot(p); await step(`ngang ${p}`, () => clipped(page)); shot(`ngang${p.replace(/\W+/g, "-")}`); }
  await rotate(0); await boot("/learn");
  await step("cuộn cho thanh địa chỉ thu lại", async () => { const a = await geometry(page); sh("input swipe 500 1500 500 400 300"); sh("input swipe 500 1500 500 400 300"); await sleep(1500); shot("thanh-dia-chi-thu"); return [a.h, (await geometry(page)).h]; });
}
if (MODE === "talkback") {
  note("gói trợ năng: " + sh("pm list packages | grep -iE 'marvin|accessib|talkback|tts'"));
  note("dịch vụ: " + sh("dumpsys accessibility | grep -iE 'installed|label' | head -12"));
}
const dump = sh("uiautomator dump /sdcard/u.xml >/dev/null; cat /sdcard/u.xml"); writeFileSync(`${OUT}/android-${MODE}-tree.xml`, dump);
writeFileSync(`${OUT}/android-${MODE}-mock.json`, await (await fetch("http://localhost:4173/__qa/log")).text());
await device.close(); process.exit(0);
