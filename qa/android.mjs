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
const set = q => fetch(`http://localhost:4173/api/__qa/set?${q}`);
sh("settings put global hide_error_dialogs 1"); sh("settings put global window_animation_scale 0"); sh("locksettings set-disabled true"); sh("settings put system screen_off_timeout 1800000"); sh("wm dismiss-keyguard");
adb("reverse", "tcp:4173", "tcp:4173");
note(`# Android giả lập (${MODE})\n\nAPI ${sh("getprop ro.build.version.sdk")}, ${sh("getprop ro.product.model")}, ${sh("wm size")}, ${sh("wm density")}, Chrome ${sh("dumpsys package com.android.chrome | grep versionName | head -1").trim()}, WebView ${sh("dumpsys webviewupdate | grep 'Current WebView package'").trim()}`);
const [device] = await _android.devices(); device.setDefaultTimeout(45_000);
const geometry = page => page.evaluate(() => {
  const cs = getComputedStyle(document.documentElement); const probe = document.createElement("div"); probe.style.cssText = "position:fixed;top:env(safe-area-inset-top);bottom:env(safe-area-inset-bottom);left:env(safe-area-inset-left);right:env(safe-area-inset-right);visibility:hidden"; document.body.append(probe); const r = probe.getBoundingClientRect(); probe.remove();
  return { w: innerWidth, h: innerHeight, vvh: Math.round(visualViewport.height), dpr: devicePixelRatio, inset: [Math.round(r.top), Math.round(innerWidth - r.right), Math.round(innerHeight - r.bottom), Math.round(r.left)], cap: ["top", "bottom", "left", "right"].map(s => cs.getPropertyValue(`--safe-area-inset-${s}`)).join("|"), scrollW: document.documentElement.scrollWidth, kb: cs.getPropertyValue("--kb-inset"), path: location.pathname + location.search };
});
const dialogs = page => page.evaluate(() => [...document.querySelectorAll('[role=dialog],[role=alertdialog],[role=menu],[role=listbox]')].map(e => `${e.getAttribute("role")}:${(e.getAttribute("aria-label") ?? document.getElementById(e.getAttribute("aria-labelledby"))?.textContent ?? "").slice(0, 40)}`));
const route = (page, p) => page.evaluate(to => { history.pushState(null, "", to); }, p).then(() => sleep(2500));
const tapEl = async (page, loc) => { const b = await loc.boundingBox(); const g = await page.evaluate(() => devicePixelRatio); const top = await webTop(page); sh(`input tap ${Math.round((b.x + b.width / 2) * g)} ${Math.round((b.y + b.height / 2) * g + top)}`); await sleep(1500); };
async function webTop(page) { if (MODE !== "chrome") return page.evaluate(() => innerHeight * devicePixelRatio).then(h => Math.max(0, 2400 - Math.round(h) - 63)); return page.evaluate(() => Math.round((screen.height - innerHeight) * devicePixelRatio)).then(v => Math.min(v, 260)); }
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
    await page.evaluate(() => { localStorage.setItem("cfop-timer-inspection", "off"); location.replace("/"); }); await sleep(5000); await route(page, "/timer");
    const t = await page.locator("[role=timer]").first().boundingBox(); const d = await page.evaluate(() => devicePixelRatio); const x = Math.round((t.x + t.width / 2) * d), y = Math.round((t.y + t.height / 2) * d + await webTop(page));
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
  await step("xoay khi giao diện tối, nền thanh hệ thống vẫn tối", async () => { await rotate(1); shot("toi-ngang"); const a = sh("dumpsys window | grep mLastAppearance | head -1"); await rotate(0); shot("toi-ve-doc"); return { ngang: a, veDoc: sh("dumpsys window | grep mLastAppearance | head -1") }; });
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
  await step("cỡ chữ hệ thống 1.3", async () => { sh("settings put system font_scale 1.3"); await sleep(1500); sh(`am force-stop ${PKG}`); await sleep(1500); sh(`am start -W -n ${PKG}/.MainActivity`); await sleep(7000); const v = await device.webView({ pkg: PKG }); const p2 = await v.page(); await sleep(1500); await route(p2, "/timer"); const digits = await p2.evaluate(() => { const e = document.querySelector("[role=timer] .cfop-digits-text").getBoundingClientRect(); return { left: Math.round(e.left), right: Math.round(e.right), w: innerWidth, vua: e.left >= 0 && e.right <= innerWidth }; }); const r = [await clipped(p2), digits, await geometry(p2)]; shot("chu-he-thong-1-3"); sh("settings put system font_scale 1.0"); await sleep(2000); return r; });
  await step("mất mạng rồi mở lại", async () => { sh("cmd connectivity airplane-mode enable"); adb("reverse", "--remove-all"); sh(`am force-stop ${PKG}`); sh(`am start -W -n ${PKG}/.MainActivity`); await sleep(7000); shot("ngoai-tuyen"); const v = await device.webView({ pkg: PKG }); const p2 = await v.page(); await route(p2, "/community"); await sleep(12000); note("navigator.onLine: " + await p2.evaluate(() => navigator.onLine)); shot("ngoai-tuyen-cong-dong"); const text = await p2.locator("#main-content").innerText(); sh("cmd connectivity airplane-mode disable"); adb("reverse", "tcp:4173", "tcp:4173"); return text.slice(0, 200); });
}
if (MODE === "chrome") {
  sh("am force-stop com.android.chrome"); adb("shell", "echo 'chrome --disable-fre --no-default-browser-check --no-first-run' > /data/local/tmp/chrome-command-line");
  await set("user=0"); sh("pm grant com.android.chrome android.permission.POST_NOTIFICATIONS"); const ctx = await device.launchBrowser({ locale: "vi-VN", args: ["--disable-features=Translate,TranslateUI,NotificationPermissionVariant,NotificationPermissionRationale", "--disable-notifications"] }); const page = ctx.pages()[0] ?? await ctx.newPage();
  const boot = (to, ls = {}) => page.goto(`http://localhost:4173/api/__qa/boot?to=${encodeURIComponent(to)}&ls=${encodeURIComponent(JSON.stringify({ "cfop-language": "vi", "cfop-theme": "light", ...ls }))}`).then(() => sleep(4000));
  await boot("/"); shot("truoc-khi-dong-hop-chrome"); await back(); await boot("/"); await common(page);
  note("\n## Chrome: Back, bàn phím, nhấn giữ, xoay");
  await boot("/history"); await boot("/timer", { "cfop-timer-inspection": "off" });
  await step("CloseWatcher có", () => page.evaluate(() => "CloseWatcher" in window));
  await step("Back khi bộ chọn mở", async () => { await page.getByRole("combobox").first().click(); await sleep(1200); const open = await dialogs(page); await back(); return { open, dialogs: await dialogs(page), path: (await geometry(page)).path }; }); await boot("/history"); await boot("/timer", { "cfop-timer-inspection": "off" });
  await step("Back khi hộp Tùy chọn mở", async () => { await page.getByRole("button", { name: /Tùy chọn/ }).first().click(); await sleep(1500); const open = await dialogs(page); shot("tuy-chon"); await back(); return { open, dialogs: await dialogs(page), path: (await geometry(page)).path }; });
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
  const TB = "com.google.android.marvin.talkback";
  adb("root"); await sleep(3000); adb("wait-for-device"); adb("reverse", "tcp:4173", "tcp:4173");
  note(`TalkBack ${sh(`dumpsys package ${TB} | grep versionName | head -1`).trim()}`);
  await set("user=0"); sh(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS`); sh(`pm grant ${TB} android.permission.POST_NOTIFICATIONS`);
  sh(`am start -W -n ${PKG}/.MainActivity`); await sleep(7000);
  let page = await (await device.webView({ pkg: PKG })).page();
  await page.evaluate(() => { localStorage.setItem("cfop-language", "vi"); localStorage.setItem("cfop-theme", "light"); localStorage.setItem("cfop-timer-inspection", "off"); location.assign("/timer"); }); await sleep(5000);
  const on = () => { sh(`settings put secure enabled_accessibility_services ${TB}/${TB}.TalkBackService`); sh("settings put secure accessibility_enabled 1"); };
  on(); await sleep(6000);
  const dirs = sh(`ls /data/user_de/0/${TB}/shared_prefs /data/data/${TB}/shared_prefs`); note("tệp cài đặt: " + dirs.replace(/\n/g, " "));
  // Bật nhật ký chi tiết và khung hiện chữ đang đọc của TalkBack.
  sh("settings put secure accessibility_enabled 0"); sh("settings delete secure enabled_accessibility_services"); await sleep(1500);
  for (const dir of [`/data/user_de/0/${TB}/shared_prefs`, `/data/data/${TB}/shared_prefs`]) for (const f of sh(`ls ${dir}`).split(/\s+/).filter(x => /_preferences\.xml$/.test(x))) {
    const xml = sh(`cat ${dir}/${f}`); const clean = xml.replace(/<(string|boolean) name="(pref_log_level|pref_tts_overlay|pref_tts_overlay_key)"[^>]*?(\/>|>[^<]*<\/string>)/g, "").replace(/<map ?\/>/, "<map></map>");
    const next = clean.replace("</map>", '<string name="pref_log_level">2</string><boolean name="pref_tts_overlay" value="true" /></map>'); writeFileSync("/tmp/p.xml", next); const owner = sh(`stat -c %U:%G ${dir}/${f}`); adb("push", "/tmp/p.xml", `${dir}/${f}`); sh(`chown ${owner} ${dir}/${f}; restorecon ${dir}/${f}`);
  }
  sh(`am force-stop ${TB}`); on(); await sleep(7000);
  const bound = () => sh("dumpsys accessibility | grep -iE 'touchExplorationEnabled|Bound services|Enabled services|Crashed'").replace(/\s+/g, " ");
  for (let i = 0; i < 6 && !/touchExplorationEnabled=true/.test(bound()); i++) { note(`TalkBack chưa chạy (${i + 1}): ` + bound().slice(0, 400)); sh("settings put secure accessibility_enabled 0"); sh("settings delete secure enabled_accessibility_services"); await sleep(3000); on(); await sleep(9000); }
  note("trạng thái TalkBack: " + bound().slice(0, 400)); shot("bat-talkback");
  sh(`am start -n ${PKG}/.MainActivity`); await sleep(3000); shot("sau-khi-ve-app"); note("cửa sổ: " + focusApp());
  page = await (await device.webView({ pkg: PKG })).page();
  const touch = sh("getevent -pl | grep -B1 -E 'name' | grep -B1 -i 'multi_touch_1' | head -1").match(/\/dev\/input\/event\d+/)?.[0] ?? sh("getevent -pl").split("add device").find(x => /ABS_MT_POSITION_X/.test(x))?.match(/\/dev\/input\/event\d+/)?.[0];
  note("thiết bị chạm: " + touch);
  const M = 32767, [W, H] = [1080, 2400];
  // Ghi thẳng struct input_event (nhị phân) cho đủ nhanh: gọi sendevent từng dòng thì chạm đúp quá chậm, TalkBack không nhận.
  const ev = list => Buffer.concat(list.map(([t, c, v]) => { const b = Buffer.alloc(24); b.writeUInt16LE(t, 16); b.writeUInt16LE(c, 18); b.writeUInt32LE(v >>> 0, 20); return b; }));
  let seq = 0;
  const play = (dev, frames) => {
    const id = `g${++seq}`, dir = `/tmp/${id}`; mkdirSync(dir, { recursive: true });
    const lines = frames.map(([list, wait], i) => { writeFileSync(`${dir}/${i}`, ev(list)); return `cat /data/local/tmp/${id}/${i} > ${dev}; sleep ${wait}`; });
    writeFileSync(`${dir}/run.sh`, lines.join("\n") + "\n"); adb("push", dir, `/data/local/tmp/`); return `sh /data/local/tmp/${id}/run.sh`;
  };
  const touchFrames = (pts, wait) => [...pts.map(([x, y], i) => [[...(i ? [] : [[3, 47, 0], [3, 57, 7]]), [3, 53, Math.round(x / W * M)], [3, 54, Math.round(y / H * M)], ...(i ? [] : [[3, 58, 1024], [1, 330, 1]]), [0, 0, 0]], wait]), [[[3, 57, 0xffffffff], [1, 330, 0], [0, 0, 0]], 0.06]];
  const gesture = (pts, wait = 0.012) => sh(play(touch, touchFrames(pts, wait)));
  const kbd = sh("getevent -pl").split("add device").find(x => /KEY_LEFTALT/.test(x) && /KEY_RIGHT /.test(x))?.match(/\/dev\/input\/event\d+/)?.[0]; note("bàn phím: " + kbd);
  const keys = (...codes) => sh(play(kbd, [...codes.map((c, i) => [[[1, c, 1], [0, 0, 0]], i === codes.length - 1 ? 0.05 : 0.03]), ...[...codes].reverse().map(c => [[[1, c, 0], [0, 0, 0]], 0.02])]));
  const next = () => gesture(Array.from({ length: 6 }, (_, i) => [250 + i * 110, 1200])); const prev = () => gesture(Array.from({ length: 6 }, (_, i) => [800 - i * 110, 1200]));
  // Thử vài nhịp chạm đúp, dừng ở nhịp mà TalkBack nhận (có TYPE_VIEW_CLICKED).
  const tapFrames = (hold, gap) => { const down = id => [[3, 47, 0], [3, 57, id], [3, 53, Math.round(540 / W * M)], [3, 54, Math.round(1200 / H * M)], [3, 58, 1024], [1, 330, 1], [0, 0, 0]], up = [[3, 57, 0xffffffff], [1, 330, 0], [0, 0, 0]]; return [[down(21), hold], [up, gap], [down(22), hold], [up, 0.05]]; };
  let rhythm = null;
  const rhythms = [[0.01, 0.05], [0.02, 0.1], [0.04, 0.12], [0.001, 0.02]];
  const doubleTap = async () => {
    for (const r of rhythm ? [rhythm] : rhythms) {
      sh(play(touch, tapFrames(...r))); await sleep(900);
      const log = sh("logcat -d -v brief"); const seen = [...new Set([...log.matchAll(/(TYPE_VIEW_CLICKED|GESTURE_[A-Z_]*TAP[A-Z_]*|ACTION_CLICK)/g)].map(m => m[1]))];
      note(`  chạm đúp ${r.join("/")}: ${seen.join(", ") || "không thấy"}`);
      if (/TYPE_VIEW_CLICKED|ACTION_CLICK/.test(seen.join())) { rhythm = r; return; }
    }
  };
  const spoken = () => [...sh("logcat -d -v brief").matchAll(/(?:Speaking fragment text|text)="?([^"\n]*?)"?(?: |,|$)|talkback: .*?speak.*?"([^"]+)"/gim)].map(m => m[1] ?? m[2]).filter(Boolean);
  const said = () => [...sh("logcat -d -v brief").matchAll(/ act\(\).*?action=SPEAK\s+text="(.*?)"\s+options=/g)].map(m => m[1]);
  const hear = async (name, act, wait = 2500) => { sh("logcat -c"); await act(); await sleep(wait); note(`- ${name}\n${said().map(l => `    - "${l.slice(0, 240)}"`).join("\n") || "    - (im lặng)"}`); };
  sh("logcat -G 8M");
  await hear("mở /timer", () => route(page, "/timer"), 3000);
  sh("settings put global heads_up_notifications_enabled 0"); sh("cmd notification set_dnd priority"); sh("am force-stop com.google.android.apps.messaging");
  let how = null;
  for (const [name, act] of [["vuốt phải", next], ["Alt+Mũi tên phải", () => keys(56, 106)], ["Meta+Alt+Mũi tên phải", () => keys(125, 56, 106)]]) {
    let hits = 0;
    for (let i = 0; i < 4; i++) { await hear(`dò ${name} ${i + 1}`, async () => act(), 1500); if (said().length) hits++; }
    note(`${name}: ${hits}/4 lần chuyển mục`); if (hits >= 3) { how = act; break; }
  }
  how ??= next;
  await hear("đưa tiêu điểm về ô chọn khối", () => page.locator("[role=combobox]").first().focus());
  for (let i = 0; i < 24; i++) { await hear(`mục ${i + 1}`, async () => how(), 1300); if (/Bắt đầu giải/.test(said().join(" "))) break; }
  await hear("chạm đúp nút Bắt đầu giải", async () => doubleTap(), 3000); shot("nut-bat-dau"); note("đang chạy: " + await page.evaluate(() => document.body.dataset.timerFocus ?? ""));
  await hear("để chạy 5 giây với nút", () => sleep(5000), 0);
  await hear("chạm đúp nút Dừng đồng hồ", async () => doubleTap(), 4000); shot("nut-dung"); note("lượt sau khi dùng nút: " + await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length));
  shot("vuot"); note("trạng thái sau khi duyệt: " + JSON.stringify(await page.evaluate(() => [document.body.dataset.timerFocus ?? "", JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length])));
  await hear("chạm đồng hồ để chọn", async () => { const t = await page.locator("[role=timer]").first().boundingBox(); const d = await page.evaluate(() => devicePixelRatio); globalThis.pt = [Math.round((t.x + t.width / 2) * d), Math.round((t.y + t.height / 2) * d) + 128]; gesture([globalThis.pt, globalThis.pt, globalThis.pt], 0.08); }, 2500);
  await hear("chạm đúp và giữ rồi thả (bắt đầu)", async () => { sh(play(touch, [...touchFrames([globalThis.pt, globalThis.pt], 0.03), ...touchFrames(Array(8).fill(globalThis.pt), 0.15)])); }, 1500); shot("cham-dup-giu");
  note("đang chạy: " + await page.evaluate(() => document.body.dataset.timerFocus ?? ""));
  await hear("để chạy 6 giây", () => sleep(6000), 0);
  await hear("chạm đúp để dừng", async () => doubleTap(), 3500); shot("dung"); note("lượt: " + await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length));
  await hear("mở Tùy chọn", async () => { await page.getByRole("button", { name: /Tùy chọn/ }).first().focus(); await sleep(1500); await doubleTap(); }, 3000); shot("tuy-chon");
  await hear("vuốt trong hộp", async () => { next(); await sleep(900); next(); }, 1500);
  await hear("Back", () => back(), 2500); note("hộp còn mở: " + JSON.stringify(await dialogs(page)) + " " + (await geometry(page)).path);
  await set("user=1"); await page.evaluate(() => location.assign("/community")); await sleep(5000);
  for (const [i, sel] of [[1, "article a"], [2, "article button"]]) await hear(`cộng đồng ${i}`, () => page.locator(sel).first().focus());
  await page.evaluate(() => location.assign("/awards?tab=vote")); await sleep(5000);
  await hear("nút bầu", () => page.getByRole("button", { name: /^Bầu / }).first().focus()); await hear("chạm đúp bầu", async () => doubleTap(), 3500); shot("bau");
  await page.evaluate(() => location.assign("/report-bug")); await sleep(5000);
  await hear("gửi khi trống", async () => { const b = page.locator("#main-content").getByRole("button", { name: /^Gửi/ }).first(); await b.focus(); await sleep(1500); await doubleTap(); }, 3500); shot("loi-bieu-mau");
}
const dump = sh("uiautomator dump /sdcard/u.xml >/dev/null; cat /sdcard/u.xml"); writeFileSync(`${OUT}/android-${MODE}-tree.xml`, dump);
writeFileSync(`${OUT}/android-${MODE}-mock.json`, await (await fetch("http://localhost:4173/api/__qa/log")).text());
await device.close(); process.exit(0);
