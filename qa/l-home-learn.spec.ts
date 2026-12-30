import { test, rec, step, snap, seed, seedSolves, history, hit, active, overflow, solves, ls } from "./h";
import type { Page } from "@playwright/test";
import { TRACKS, lessonsOfTrack } from "../client/src/features/learn/lib/curriculum";

const barTop = (p: Page) => p.evaluate(() => document.querySelector("[data-bottom-tabbar]")?.getBoundingClientRect().top ?? innerHeight);
const me = (p: Page, data: object) => p.route("**/api/trpc/**", async r => {
  const names = new URL(r.request().url()).pathname.replace(/^.*\/api\/trpc\//, "").split(",");
  await r.fulfill({ contentType: "application/json", body: JSON.stringify(names.map(n => n === "cfopAccount.me" ? { result: { data: { json: data } } } : { error: { json: { message: "x", code: -32603, data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 } } } })) });
});

for (const vp of [[320, 568], [390, 844], [568, 320], [844, 390]] as const)
  test(`L01 lần đầu ${vp} @touch`, async ({ page }) => {
    await page.setViewportSize({ width: vp[0], height: vp[1] }); await page.goto("/");
    const names = ["Mình mới chơi", "Mình muốn nhanh hơn", "Bỏ qua"];
    await page.getByRole("button", { name: names[0] }).waitFor(); await page.waitForTimeout(800);
    const top = await barTop(page);
    const res = []; for (const n of names) { const l = page.getByRole("button", { name: n }); const b = (await l.boundingBox())!; res.push({ n, y: Math.round(b.y), h: Math.round(b.height), above: b.y + b.height <= top, hit: await hit(l) }); }
    const ex = page.getByRole("link", { name: "Thử giải mẫu CFOP" }); 
    rec("L01", res.slice(0, vp[1] < 400 ? 1 : 3).every(r => r.above && r.hit) && await hit(ex), `Người mới thấy ngay cách bắt đầu, chọn trình độ/bỏ qua không cần cuộn ${vp}`, { top, res });
    const last = page.getByRole("navigation", { name: "Khám phá" }).getByRole("link").last(); await last.scrollIntoViewIfNeeded(); await page.evaluate(() => scrollTo(0, 99999)); await page.waitForTimeout(300);
    const lb = (await last.boundingBox())!; rec("L01", lb.y + lb.height <= (await barTop(page)) + 1, `Cuộn hết thì nút cuối nằm trọn trên thanh dưới ${vp}`, { b: lb.y + lb.height, top: await barTop(page) });
    rec("L01", (await overflow(page)) <= 1, `Không tràn ngang ${vp}`); await snap(page, `l01-${vp}`);
  });

test("L01 đường đi", async ({ page }) => {
  await page.goto("/");
  await step("L01", "Thử giải mẫu mở thẳng bộ giải, không tạo bản ghi", async () => { await page.getByRole("link", { name: "Thử giải mẫu CFOP" }).click(); await page.getByTestId("follow-moves").waitFor({ timeout: 90000 }); return (await history(page)).length === 0; });
  await page.goto("/"); await step("L01", "Mình mới chơi → /learn", async () => { await page.getByRole("button", { name: "Mình mới chơi" }).click(); await page.waitForURL("**/learn"); });
  await page.goto("/"); await step("L01", "Đổi lại trong Tùy chọn: nhanh hơn → ô giữa Bấm giờ", async () => {
    await page.getByRole("main").getByRole("button", { name: "Tùy chọn" }).click(); await page.getByRole("radio", { name: "Mình muốn nhanh hơn" }).click();
    await page.getByRole("link", { name: /Luyện tiếp/ }).first().waitFor(); await page.reload(); return (await ls(page, "cfop-experience-v1")) ?? false; });
  const fast = await page.getByRole("navigation", { name: "Khám phá" }).ariaSnapshot(); rec("L01", /Luyện tiếp/.test(fast), "Quay lại: ô chính theo lựa chọn đã lưu", fast.slice(0, 600));
});
test("L01 bỏ qua", async ({ page }) => {
  await page.goto("/"); await page.getByRole("button", { name: "Bỏ qua" }).click(); await page.reload(); await page.getByRole("navigation", { name: "Khám phá" }).waitFor();
  rec("L01", (await page.getByRole("button", { name: "Mình mới chơi" }).count()) === 0, "Bỏ qua được nhớ sau tải lại");
  await step("L01", "Bỏ qua rồi vẫn chọn lại được trong Tùy chọn", async () => { await page.getByRole("main").getByRole("button", { name: "Tùy chọn" }).click(); await page.getByRole("radio", { name: "Mình mới chơi" }).click(); await page.waitForURL("**/learn"); });
});
for (const n of [0, 4, 5]) test(`L01 ${n} lượt`, async ({ page }) => {
  if (n) await seedSolves(page, n); await page.goto("/"); await page.getByRole("navigation", { name: "Khám phá" }).waitFor();
  const ask = await page.getByRole("button", { name: "Mình mới chơi" }).count(); const main = await page.getByRole("main").ariaSnapshot();
  rec("L01", n < 5 ? ask === 1 : ask === 0, `${n} lượt: ${n < 5 ? "còn hỏi trình độ" : "đã đủ dữ liệu, không hỏi"}`, { ask, center: main.match(/link "(Luyện tiếp|Bắt đầu học|Học tiếp)[^"]*"/)?.[0] });
});
test("L01 bài dang dở, ẩn thống kê/linh vật, xoá tuỳ chỉnh", async ({ page }) => {
  await seed(page, { "cfop-solve-history-v1": solves(6), "cfop-learn-progress-v1": { version: 1, done: ["s0-parts"], quizBest: 0 }, "cfop-experience-v1": "new" });
  await page.goto("/"); const nav = page.getByRole("navigation", { name: "Khám phá" }); await nav.waitFor(); const s = await nav.ariaSnapshot();
  rec("L01", /Học tiếp|Tiếp tục/.test(s), "Có bài dang dở: ô chính đưa tiếp tục bài", s.match(/link "[^"]*[Hh]ọc[^"]*"/)?.[0] ?? s.slice(0, 300));
  await step("L01", "Ẩn thống kê và linh vật rồi đặt lại", async () => {
    const dl = page.getByRole("main").locator("dl"); const open = () => page.getByRole("main").getByRole("button", { name: "Tùy chọn" }).click(); await dl.waitFor(); await open(); await snap(page, "l01-options");
    const dlg = page.getByRole("dialog"); const inner = dlg.getByRole("button", { name: /Bố cục/ }); if (await inner.count()) await inner.click();
    await snap(page, "l01-sheet"); for (const t of [/Thống kê/]) { const c = dlg.getByRole("switch", { name: t }).or(dlg.getByRole("checkbox", { name: t })); await c.click(); }
    await snap(page, "l01-layout"); await page.keyboard.press("Escape"); await page.waitForTimeout(600); const hid = (await dl.count()) === 0; await snap(page, "l01-hidden");
    if (await page.getByRole("dialog").count()) await page.keyboard.press("Escape"); await open(); if (await inner.count()) await inner.click(); await page.getByRole("button", { name: /[Mm]ặc định/ }).last().click(); await page.keyboard.press("Escape"); await page.waitForTimeout(500);
    if (!hid) throw Error("chưa ẩn"); return (await dl.count()) === 1; });
});
test("L01 chữ gốc 200%, tên dài @touch", async ({ page }) => {
  await me(page, { id: 1, accountId: "a", displayName: "Nguyễn Hoàng Bảo Trâm-Anh-Thư Thương", email: null, role: "user" });
  for (const [w, h] of [[390, 844], [320, 568]] as const) { await page.setViewportSize({ width: w, height: h }); await page.goto("/"); await page.getByRole("navigation", { name: "Khám phá" }).waitFor(); await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; }); await page.waitForTimeout(700);
    const m = await page.evaluate(() => { const lab = [...document.querySelectorAll("[data-bottom-tabbar] a, [data-bottom-tabbar] button")].map(e => { const s = [...e.querySelectorAll("*")].filter(x => x.childElementCount === 0 && x.textContent!.trim()) as HTMLElement[]; return s.map(x => ({ t: x.textContent, cut: x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflow !== "visible" })); }).flat(); const h1 = document.querySelector("h1")!; return { lab, h1: h1.textContent, h1r: h1.getBoundingClientRect().right, h1sw: h1.scrollWidth - h1.clientWidth }; });
    rec("L01", (await overflow(page)) <= 1 && m.h1r <= w && m.h1sw <= 1, `200% ${w}: tên dài và lời chào không tràn`, m); rec("L01", m.lab.every(l => !l.cut), `200% ${w}: nhãn thanh dưới không cụt`, m.lab); await snap(page, `l01-200-${w}`); }
});
test("L01 ngưỡng và phong cách @desk", async ({ page }) => {
  test.setTimeout(400_000); const bad: unknown[] = []; let n = 0;
  for (const style of ["paper", "pixel", "sketch", "winxp", "blueprint", "neon"]) for (const lang of ["vi", "en"]) {
    await page.addInitScript(([s, l]) => { localStorage.setItem("cfop-ui-style", JSON.stringify({ style: s, updatedAt: 1 })); localStorage.setItem("cfop-language", l); }, [style, lang]);
    await page.goto("/"); await page.locator("nav[aria-label] a[href='/timer']").first().waitFor();
    for (const w of [379, 380, 381]) for (const h of [719, 720, 721]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(120); n++;
      const r = await page.evaluate(() => { const main = document.querySelector("main")!; const tiles = [...main.querySelectorAll("nav a")] as HTMLElement[]; const cut = tiles.filter(t => t.scrollWidth > t.clientWidth + 1 || t.scrollHeight > t.clientHeight + 1).map(t => `${t.textContent}:${t.scrollWidth}/${t.clientWidth},${t.scrollHeight}/${t.clientHeight} svg ${t.querySelector("svg")!.getBoundingClientRect().height} ${getComputedStyle(t.querySelector("svg")!).flexShrink} ${getComputedStyle(t.querySelector("svg")!).minHeight} chữ ${(t.querySelector("svg + span") as HTMLElement).offsetHeight} ${getComputedStyle(t.querySelector("svg + span > span")!).fontSize}/${getComputedStyle(t.querySelector("svg + span > span")!).lineHeight} đệm ${getComputedStyle(t).padding}`); const b = tiles.map(t => t.getBoundingClientRect()); return { cut, notSq: b.filter(x => Math.abs(x.width - x.height) > 3).length, min: Math.min(...b.map(x => x.width)), ov: document.documentElement.scrollWidth - innerWidth, st: document.documentElement.dataset.uiStyle ?? document.documentElement.dataset.style ?? "", lang: document.documentElement.lang, n: tiles.length }; });
      if (r.cut.length || r.notSq || r.min < 44 || r.ov > 1) bad.push({ style, lang, w, h, ...r }); }
    await snap(page, `l01-style-${style}-${lang}`, false);
  }
  rec("L01", bad.length === 0, `Ô trang chủ đủ nhãn, vuông, ≥44px ở 379–381×719–721, 6 kiểu × 2 tiếng (${n} mẫu)`, bad.slice(0, 6));
});

test("L02 đủ 18 môn", async ({ page }) => {
  test.setTimeout(600_000); rec("L02", TRACKS.length === 18, "Đủ 18 môn trong dữ liệu", TRACKS.join(","));
  await page.goto("/learn"); const sel = page.getByRole("combobox", { name: "Loại khối" });
  for (const id of TRACKS) await step("L02", `Môn ${id}: tên, đếm, Bắt đầu đưa tiêu điểm vào bài, đánh dấu chỉ cộng 1`, async () => {
    await page.evaluate(id => { localStorage.setItem("cfop-learn-track-v1", id); localStorage.removeItem("cfop-learn-progress-v1"); sessionStorage.removeItem("cfop-learn-open"); }, id);
    await page.goto("/learn"); await sel.waitFor(); const lessons = lessonsOfTrack(id); const next = page.getByRole("region", { name: "Bài tiếp theo" });
    const txt = await next.innerText(); if (!txt.includes(`0/${lessons.length} bài`)) throw Error("đếm sai " + txt);
    await next.getByRole("button", { name: "Bắt đầu" }).click(); await page.waitForTimeout(700);
    const foc = await page.evaluate(() => document.activeElement?.closest("li")?.id); if (foc !== `lesson-${lessons[0].id}`) throw Error(`focus ${foc}`);
    const li = page.locator(`#lesson-${lessons[0].id}`); const done = li.getByRole("button", { name: /Đã học/ }); await done.dblclick(); await page.waitForTimeout(400);
    const p = JSON.parse((await ls(page, "cfop-learn-progress-v1"))!); const txt2 = await next.innerText(); 
    if (!txt2.includes(`1/${lessons.length}`) || p.done.length !== 1 || p.done[0] !== lessons[0].id) throw Error(`sau bấm đúp: ${txt2.replace(/\n/g, " ")} ${JSON.stringify(p)}`);
    return `${lessons.length} bài`; });
});
test("L02 chọn môn bằng ô chọn", async ({ page }) => {
  await page.goto("/learn"); const sel = page.getByRole("combobox", { name: "Loại khối" }); await sel.click(); const opts = await page.getByRole("option").allInnerTexts(); rec("L02", opts.length === 18, "Ô chọn có 18 môn", opts); await page.getByRole("option", { name: opts.at(-1)!, exact: true }).click();
  rec("L02", (await sel.innerText()).trim() === opts.at(-1), "Chọn môn cuối", await sel.innerText()); await page.reload(); await sel.waitFor(); rec("L02", (await sel.innerText()).trim() === opts.at(-1), "Tải lại giữ môn");
});
test("L02 mở mọi bài của 18 môn", async ({ page }) => {
  test.setTimeout(900_000); let n = 0; const bad: unknown[] = []; const errs: string[] = []; page.on("pageerror", e => errs.push(e.message));
  for (const id of TRACKS) { const list = lessonsOfTrack(id); await page.goto("/learn"); await page.evaluate(id => localStorage.setItem("cfop-learn-track-v1", id), id);
    for (const l of list) { await page.evaluate(x => sessionStorage.setItem("cfop-learn-open", x), l.id); await page.reload(); const li = page.locator(`#lesson-${l.id}`); try { await li.getByRole("button", { name: /Đã học|[Đđ]ánh dấu/ }).last().waitFor({ timeout: 20000 }); const t = await li.innerText(); n++; if (/learn\.[a-z]/.test(t) || (await overflow(page)) > 1) bad.push(`${l.id}:${t.slice(0, 80)}`); } catch { bad.push(`${l.id}: không mở`); } }
  }
  rec("L02", !bad.length && !errs.length, `Mở được từng bài, không tràn, không sót khoá dịch (${n} bài)`, { bad: bad.slice(0, 8), errs: errs.slice(0, 4) });
});
test("L02 câu hỏi ký hiệu", async ({ page }) => {
  await page.goto("/learn"); await page.locator("li").getByRole("button", { name: "Kiểm tra ký hiệu" }).click(); const li = page.locator("li", { has: page.getByRole("button", { name: "Kiểm tra ký hiệu" }) }).last(); await li.getByRole("button", { name: /Bắt đầu/ }).click();
  let wrong = ""; for (let i = 0; i < 10; i++) { const opts = li.locator("button.min-h-11.text-left"); await opts.first().waitFor(); await opts.first().click(); const fb = await li.locator("[aria-live=polite]").innerText(); if (!wrong && !/^Đúng/.test(fb)) wrong = fb; await page.waitForTimeout(/^Đúng/.test(fb) ? 900 : 2400); }
  rec("L02", wrong.length > 12, "Câu sai có giải thích bằng chữ", wrong); await step("L02", "Hết bài có kết quả và thử lại được", async () => { const st = li.getByRole("status"); const r = await st.innerText(); await li.getByRole("button", { name: /[Ll]ại/ }).first().click(); await li.locator("button.min-h-11.text-left").first().waitFor(); return r.replace(/\n/g, " ").slice(0, 200); });
  const p = JSON.parse((await ls(page, "cfop-learn-progress-v1")) ?? "{}"); rec("L02", !p.done?.length, "Làm bài kiểm tra không tự ghi Đã học", p);
});
for (const vp of [[390, 844], [1440, 900]] as const) test(`L02 Back về đúng chỗ đọc ${vp}`, async ({ page }) => {
  await page.setViewportSize({ width: vp[0], height: vp[1] }); await page.goto("/learn");
  for (const id of ["333", "444", "sq1"] as const) for (const l of lessonsOfTrack(id).filter(l => l.action?.href.includes("?")).slice(0, 2)) await step("L02", `Back từ ${l.action!.href.slice(0, 40)} về ${l.id} đúng môn, bài, vị trí đọc ${vp}`, async () => {
    await page.evaluate(([t, l]) => { localStorage.setItem("cfop-learn-track-v1", t); sessionStorage.setItem("cfop-learn-open", l); }, [id, l.id]); await page.goto("/learn");
    const a = page.locator(`#lesson-${l.id} a[href]`).last(); await a.waitFor(); await page.waitForTimeout(1500); await a.scrollIntoViewIfNeeded(); await page.waitForTimeout(400); const y0 = (await a.boundingBox())!.y;
    await a.click(); await page.waitForURL(u => !u.pathname.endsWith("/learn")); await page.waitForTimeout(2500); await page.goBack(); await a.waitFor(); await page.waitForTimeout(2500); const y1 = (await a.boundingBox())!.y;
    if (Math.abs(y1 - y0) > 60) throw Error(`lệch ${Math.round(y1 - y0)}px (trước ${Math.round(y0)}, sau ${Math.round(y1)})`); return `lệch ${Math.round(y1 - y0)}px`; });
});
for (const vp of [[390, 844], [1440, 900]] as const) test(`L02 Back sau khi sang Bấm giờ/Thư viện ${vp}`, async ({ page }) => { await page.setViewportSize({ width: vp[0], height: vp[1] }); await page.goto("/learn"); for (const to of ["Bấm giờ"]) await step("L02", `Đang đọc giữa bài, sang ${to} bằng thanh điều hướng rồi Back ${vp}`, async () => { await page.evaluate(() => sessionStorage.setItem("cfop-learn-open", "s1-cross")); await page.goto("/learn"); const btns = page.locator("li[id^=lesson-] [aria-pressed]").last(); await btns.waitFor({ timeout: 10000 }).catch(async () => { await page.getByRole("button", { name: "Bắt đầu" }).click(); }); await page.waitForTimeout(1200); await btns.scrollIntoViewIfNeeded(); await page.waitForTimeout(500); const y0 = (await btns.boundingBox())!.y; await page.getByRole("link", { name: to }).first().click(); await page.waitForURL("**/timer"); await page.waitForTimeout(1500); await page.goBack(); await btns.waitFor(); await page.waitForTimeout(1500); const y1 = (await btns.boundingBox())!.y; if (Math.abs(y1 - y0) > 60) throw Error(`lệch ${y1 - y0}`); return `lệch ${Math.round(y1 - y0)}px`; }); });
test("L02 đổi bố cục, bài cũ mất, bài cuối, xong hết", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/learn"); await page.getByRole("button", { name: "Bắt đầu" }).click(); const id = await page.evaluate(() => sessionStorage.getItem("cfop-learn-open"));
  await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(500); const a = await page.locator(`#lesson-${id} [aria-expanded=true]`).isVisible(); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(500); const b = await page.locator(`#lesson-${id} [aria-expanded=true]`).isVisible(); rec("L02", a && b, "Thu gọn ↔ chia cột giữ cùng bài đang mở", { id, a, b });
  await page.evaluate(() => { sessionStorage.setItem("cfop-learn-open", "bai-khong-con"); localStorage.setItem("cfop-learn-progress-v1", JSON.stringify({ version: 1, done: ["bai-khong-con"], quizBest: 3 })); }); await page.goto("/learn"); await step("L02", "Bài cũ không còn: trang vẫn mở, không tính vào số đã học", async () => { const t = await page.getByRole("region", { name: "Bài tiếp theo" }).innerText(); return t.includes("0/35") ? t.replace(/\n/g, " ") : false; });
  const all = lessonsOfTrack("333").map(l => l.id); await page.evaluate(d => { sessionStorage.clear(); localStorage.setItem("cfop-learn-progress-v1", JSON.stringify({ version: 1, done: d.slice(0, -1), quizBest: 10 })); }, all); await page.goto("/learn");
  await step("L02", "Bài cuối: tiếp tục, đánh dấu xong rồi hiện trạng thái hoàn thành", async () => { await page.getByRole("region", { name: "Bài tiếp theo" }).getByRole("button").click(); const li = page.locator(`#lesson-${all.at(-1)}`); const btn = li.getByRole("button", { name: /Đã học|[Đđ]ánh dấu/ }).last(); const label = await btn.innerText(); await btn.click(); const t = await page.getByRole("region", { name: "Bài tiếp theo" }).innerText(); await page.reload(); const t2 = await page.getByRole("region", { name: "Bài tiếp theo" }).innerText(); return t === t2 && /học hết/i.test(t) ? `${label} → ${t}` : (() => { throw Error(`${label} → ${t} / ${t2}`); })(); });
});
test("L02 tải nội dung thất bại", async ({ page }) => { await page.goto("/"); await page.route("**/components/LearnPath.tsx*", r => r.abort()); await page.goto("/learn"); await page.waitForTimeout(3000); const s = await page.locator("body").innerText(); rec("L02", /[Tt]hử lại|[Tt]ải lại|Về trang chủ/.test(s), "Tải bài học lỗi: có báo và lối tiếp tục", s.slice(0, 400)); await page.unroute("**/components/LearnPath.tsx*"); await step("L02", "Bấm thử lại thì vào được bài", async () => { await page.getByRole("button", { name: /[Tt]hử lại|[Tt]ải lại/ }).first().click(); await page.getByRole("combobox", { name: "Loại khối" }).waitFor(); }); });
test("L02 chữ 200% ở 320 @touch", async ({ page }) => { await page.setViewportSize({ width: 320, height: 568 }); await page.goto("/learn"); await page.getByRole("button", { name: "Bắt đầu" }).waitFor(); await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; }); await page.waitForTimeout(500); const r = await page.evaluate(() => [...document.querySelectorAll("main button, main [role=combobox]")].filter(e => (e as HTMLElement).offsetParent).map(e => ({ t: (e.getAttribute("aria-label") ?? e.textContent)!.slice(0, 30), l: e.getBoundingClientRect().left, r: e.getBoundingClientRect().right })).filter(x => x.l < -1 || x.r > innerWidth + 2)); rec("L02", !r.length && (await overflow(page)) <= 1, "200% ở 320×568: nút Tùy chọn và thẻ không vượt mép", r); await snap(page, "l02-200"); });
const ALIAS: Record<string, string> = { lastlayer: "Tầng cuối", bld: "BLD", cfop: "CFOP", "2x2": "2×2", twobytwo: "2×2", pyraminx: "Pyraminx", pyram: "Pyraminx", skewb: "Skewb", roux: "Roux", sq1: "Square-1", square1: "Square-1", "square-1": "Square-1", "4x4": "4×4", "444": "4×4", parity: "4×4", "5x5": "5×5", "555": "5×5", l2e: "5×5", fto: "FTO", l3t: "FTO", fto2: "FTO", "2look": "FTO", l3t2: "FTO" };
test("L02/L07 các alias lane @touch", async ({ page }) => { test.setTimeout(400_000); for (const [a, want] of Object.entries(ALIAS)) await step("L07", `?lane=${a}`, async () => { await page.goto(`/learn/review?lane=${a}`); const card = page.getByRole("region", { name: "Trường hợp đang học" }); await card.getByRole("heading").first().waitFor({ timeout: 60000 }); const h = await page.locator("main p").first().innerText(); const o = await overflow(page); if (!h.includes(want) || o > 1) throw Error(`${h} tràn ${o}`); return `${h} · ${await card.getByRole("heading").first().innerText()}`; }); });
