import { expect, test, type Page } from "@playwright/test";
import { pickView } from "./helpers/pickView";

test.use({ viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true });

/**
 * Read all related rectangles together in the browser. Follow scrolls itself
 * into view on a phone and the app uses smooth scrolling; separate boundingBox
 * awaits can otherwise compare coordinates from different scroll positions.
 * Two consecutive frames also cover the responsive relayout after rotation.
 */
async function expectFollowLayout(page: Page, layout: "stacked" | "landscape" | "tablet") {
  await expect(async () => {
    const { first, second } = await page.locator("[data-follow]").evaluate(async root => {
      const rect = (selector: string) => {
        const element = root.querySelector(selector);
        if (!element) throw new Error(`Missing follow geometry: ${selector}`);
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      };
      const read = () => ({
        stage: rect("[data-follow-stage]"),
        guide: rect("[data-follow-guide]"),
        preview: rect("[data-solution-stage]"),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      });
      const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      await frame();
      const first = read();
      await frame();
      return { first, second: read() };
    });
    // Require an actual, stable layout rather than betting on a moment during
    // the scroll or a transient state while the viewport is being resized.
    for (const name of ["stage", "guide", "preview"] as const) {
      expect(second[name].width, `${name} width`).toBeGreaterThan(0);
      expect(second[name].height, `${name} height`).toBeGreaterThan(0);
      for (const axis of ["x", "y", "width", "height"] as const) {
        expect(Math.abs(first[name][axis] - second[name][axis]), `${name}.${axis} settled`).toBeLessThanOrEqual(1);
      }
    }
    const { stage: a, guide: b, preview, overflow } = second;
    expect(overflow).toBeLessThanOrEqual(2);
    if (layout === "landscape") {
      expect(a.x + a.width).toBeLessThanOrEqual(b.x + 2);
      expect(b.width).toBeGreaterThan(a.width);
      expect(preview.height).toBeLessThan(200);
    } else {
      expect(Math.abs(a.x - b.x)).toBeLessThanOrEqual(2);
      expect(b.y).toBeGreaterThanOrEqual(a.y + a.height - 2);
      if (layout === "tablet") expect(preview.height).toBeGreaterThan(300);
    }
  }).toPass({ timeout: 10_000 });
}

// A deterministic geometry regression: scrolling between two independent
// bounding boxes reproduces the false overlap even with a real 24px grid gap.
// The shared-frame check must still confirm the strictly stacked layout.
test("stacked geometry is measured in a common frame, not across scroll positions", async ({ page }) => {
  await page.setContent(`
    <!DOCTYPE html><html><head>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>html,body{margin:0} [data-follow]{display:grid; gap:24px; margin:0 8px}</style></head><body>
    <div style="height:100px"></div>
    <main data-follow>
      <section data-follow-stage style="height:320px"><div data-solution-stage style="height:200px"></div></section>
      <section data-follow-guide style="height:300px"></section>
    </main>
    <div style="height:500px"></div></body></html>
  `);
  const earlierStage = (await page.locator("[data-follow-stage]").boundingBox())!;
  await page.evaluate(() => window.scrollTo(0, 75));
  expect(await page.evaluate(() => window.scrollY)).toBe(75);
  const laterGuide = (await page.locator("[data-follow-guide]").boundingBox())!;
  expect(laterGuide.y).toBeLessThan(earlierStage.y + earlierStage.height - 2);
  await expectFollowLayout(page, "stacked");
});

test("Follow keeps the cube beside the wider guide in short landscape and offers direct phase selection", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    localStorage.setItem("cfop-app-solver-settings-v1", JSON.stringify({
      crossColor: "D", opening: "cross", lastLayer: "oll_pll",
    }));
  });
  await page.goto("/learn/solve");
  await page.getByRole("button", { name: /^CFOP/ }).click();
  await pickView(page, "Ký hiệu scramble");
  await page.locator("#home-scramble").fill("R U R' U' L2 D F2 U R2 B' L F'");
  await page.getByRole("button", { name: /Giải khối của tôi/ }).click();
  await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 120_000 });
  const guide = page.locator("[data-follow-guide]");
  const preview = page.locator("[data-solution-stage]");
  const picker = page.getByRole("combobox", { name: "Chọn bước lời giải" });
  await expectFollowLayout(page, "stacked");
  await picker.tap();
  const options = page.getByRole("option");
  await expect(options).toHaveCount(7);
  for (const phase of ["Cross", "F2L 1", "F2L 2", "F2L 3", "F2L 4", "OLL", "PLL"]) {
    await expect(page.getByRole("option", { name: phase, exact: true })).toHaveCount(1);
  }
  await page.getByRole("option", { name: "PLL", exact: true }).tap();
  await expect(picker).toHaveText("PLL");

  await page.setViewportSize({ width: 844, height: 390 });
  await expectFollowLayout(page, "landscape");
  const next = guide.getByRole("button", { name: "Tiếp", exact: true });
  await next.scrollIntoViewIfNeeded();
  const cube = (await preview.boundingBox())!;
  expect(cube.y).toBeLessThan(390);
  expect(cube.y + cube.height).toBeGreaterThan(0);
  expect((await next.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const moves = page.getByTestId("follow-moves");
  await expect(moves.locator("li").nth(0).getByRole("button")).toHaveAttribute("aria-current", "step");
  await next.tap();
  await expect(moves.locator("li").nth(1).getByRole("button")).toHaveAttribute("aria-current", "step");

  await page.setViewportSize({ width: 820, height: 1180 });
  await expectFollowLayout(page, "tablet");
  await expect(picker).toHaveText("PLL");
  await page.getByText("Xem cả lời giải", { exact: true }).tap();
  await expect(guide.getByRole("button", { name: /^7 PLL$/ })).toBeVisible();
});

/** Tâm của đích phải thuộc chính nó: không bị thanh dính hay thanh điều hướng phủ lên. */
async function expectHittable(locator: import("@playwright/test").Locator, label: string) {
  await expect(async () => {
    const hit = await locator.evaluate(element => {
      const box = element.getBoundingClientRect();
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return Boolean(top && (element === top || element.contains(top)));
    });
    expect(hit, label).toBe(true);
  }).toPass({ timeout: 10_000 });
}

/** Isolated diagnostic, never a product change. Log only synthetic geometry and target categories. */
async function installReachabilityTrace(page: Page) {
  await page.addInitScript(() => {
    const rows: unknown[] = [];
    const find = (text: string) => Array.from(document.querySelectorAll('[data-follow-guide] button'))
      .find(el => el.textContent?.trim() === text) ?? null;
    const picker = () => document.querySelector('[data-follow-guide] [role="combobox"]');
    const category = (el: EventTarget | null): string => {
      if (el === window || el === document || el === document.documentElement) return "viewport";
      if (el === document.body) return "body";
      if (!(el instanceof Element)) return "none";
      const p = picker(), next = find("Tiếp"), back = find("Lùi");
      if (p?.contains(el)) return "picker";
      if (next?.contains(el)) return "next";
      if (back?.contains(el)) return "back";
      if (el.closest('[data-testid="follow-moves"]')) return "moves";
      if (el.closest("[data-follow]")) return "follow";
      return "outside";
    };
    const rect = (el: Element | null) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return [b.x,b.y,b.width,b.height,b.y+scrollY].map(Math.round);
    };
    const read = (event: string, detail: unknown = null) => {
      if (!document.querySelector("[data-follow]")) return;
      const p = picker(), box = p?.getBoundingClientRect(), css = getComputedStyle(document.documentElement);
      rows.push({
        t: Math.round(performance.now()), event, detail, active: category(document.activeElement),
        y: Math.round(scrollY), docH: document.documentElement.scrollHeight,
        viewport: [innerWidth, innerHeight, visualViewport?.offsetTop, visualViewport?.height, visualViewport?.scale],
        root: rect(document.querySelector("[data-follow]")), guide: rect(document.querySelector("[data-follow-guide]")),
        picker: rect(p), next: rect(find("Tiếp")), back: rect(find("Lùi")),
        moves: rect(document.querySelector('[data-testid="follow-moves"]')),
        hit: box ? category(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)) : "none",
        css: [css.scrollBehavior,css.scrollPaddingTop,css.scrollPaddingBottom,p ? getComputedStyle(p).scrollMarginBottom : null],
      });
      if(rows.length>100) rows.splice(1,1); // retain mount marker and newest 99 rows
    };
    Object.assign(window,{__followTrace:rows,__followTraceRead:read});
    let until=0, scheduled=false, frame=0;
    const sample=()=>{if(++frame%4===0)read("frame");if(performance.now()<until)requestAnimationFrame(sample);else scheduled=false;};
    const around=()=>{until=performance.now()+800;if(!scheduled){scheduled=true;requestAnimationFrame(sample);}};
    for(const name of ["focusin","focusout","keydown","keyup","scroll","scrollend","resize"]) {
      window.addEventListener(name,e=>{
        read(name,{target:category(e.target),related:category(e instanceof FocusEvent ? e.relatedTarget:null),
          key:e instanceof KeyboardEvent ? (e.key==="Enter" ? "enter":"other"):null});
        if(name==="focusin" || name==="keydown")around();
      },true);
    }
    const focus=HTMLElement.prototype.focus;
    HTMLElement.prototype.focus=function(...args){
      if(this.closest("[data-follow]"))read("focus:before",{target:category(this),preventScroll:args[0]?.preventScroll??false});
      try{return Reflect.apply(focus,this,args);}finally{if(this.closest("[data-follow]"))read("focus:after",{target:category(this)});}
    };
    const into=Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView=function(...args){
      const o=args[0];
      read("scrollIntoView",{target:category(this),behavior:typeof o==="object"?o.behavior:null,block:typeof o==="object"?o.block:null});
      return Reflect.apply(into,this,args);
    };
  });
}

async function printReachabilityTrace(page:Page,label:string) {
  const rows=await page.evaluate(()=>{
    const w=window as Window & {__followTrace?:unknown[];__followTraceRead?:(event:string)=>void};
    w.__followTraceRead?.("result");
    return w.__followTrace;
  });
  console.log("FOLLOW_TRACE",label,JSON.stringify(rows));
}

async function exerciseReachability(page: Page, viewport: {width:number;height:number}, label: string, trace: boolean) {
  await page.setViewportSize(viewport);
  if(trace) await installReachabilityTrace(page);
  await page.goto("/learn/solve?k=cfop&s=R+U+R%27+U%27+L2+D+F2+U+R2+B%27+L+F%27");
  try {
    await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 120_000 });
    const guide = page.locator("[data-follow-guide]");
    const targets = {
      picker: page.getByRole("combobox", { name: "Chọn bước lời giải" }),
      back: guide.getByRole("button", { name: "Lùi", exact: true }),
      next: guide.getByRole("button", { name: "Tiếp", exact: true }),
    };
    // Máy 320×568: vừa mở đã bấm được Tiếp cạnh khối, chưa cần cuộn hay Tab.
    if (viewport.height === 568) await expectHittable(targets.next, "next khi vừa mở");
    await targets.next.focus();
    await targets.next.press("Enter");
    for (const [name, target] of Object.entries(targets)) {
      await target.focus();
      await expectHittable(target, name);
    }
    if(trace) await printReachabilityTrace(page,label+":pass").catch(()=>undefined);
  } catch(error) {
    if(trace) await printReachabilityTrace(page,label+":fail").catch(()=>undefined);
    throw error;
  }
}

for (const viewport of [{ width: 320, height: 568 }, { width: 568, height: 320 }, { width: 640, height: 360 }]) {
  test(`Follow controls stay reachable at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    test.setTimeout(180_000);
    await exerciseReachability(page,viewport,`suite:${viewport.width}x${viewport.height}`,viewport.width===640 || viewport.width===568);
  });
}

// DIAGNOSTIC BRANCH ONLY, NEVER MERGE: same test actions/assertions, one baseline and one controlled CPU rate.
{
  for(const rate of [1,4]) {
    test(`Follow diagnostic 640x360 CPU ${rate}x`,async({page})=>{
      test.setTimeout(180_000);
      const session=await page.context().newCDPSession(page);
      await session.send("Emulation.setCPUThrottlingRate",{rate});
      try {
        await exerciseReachability(page,{width:640,height:360},`cpu:${rate}x`,true);
      } finally {
        await session.send("Emulation.setCPUThrottlingRate",{rate:1}).catch(()=>undefined);
        await session.detach().catch(()=>undefined);
      }
    });
  }
}
