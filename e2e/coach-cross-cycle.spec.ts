import { expect, test } from "@playwright/test";

test("Cross cycle: measured drills, safe normal Timer setup and full-solve Cross remeasurement", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    if (localStorage.getItem("cfop-solve-history-v1")) return;
    const createdAt = Date.now() - 86_400_000;
    const common = {
      createdAt, elapsedMs: 10_000, inspectionMs: 0, penalty: "none", input: "R U",
      inputKind: "scramble", moves: 0, solution: "", note: "", tags: [], eventId: "333", source: "manual",
      phaseSplits: [
        { phase: "Cross", elapsedMs: 2000, markedAtMs: 2000 },
        { phase: "F2L", elapsedMs: 6000, markedAtMs: 8000 },
        { phase: "OLL", elapsedMs: 1000, markedAtMs: 9000 },
        { phase: "PLL", elapsedMs: 1000, markedAtMs: 10000 },
      ],
    };
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(Array.from({length:5}, (_,i)=>({...common,id:`cross-before-${i}`}))));
    localStorage.setItem("cfop-timer-event","222");
    localStorage.setItem("cfop-timer-inspection","off");
    localStorage.setItem("cfop-timer-hold-ms","0");
  });
  const countSolves = () => page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length);
  await page.goto("/coach");
  const drill = page.getByRole("region", {name:"Luyện Cross riêng"});
  const cycle = page.getByRole("region",{name:"Theo dõi vòng luyện Cross"});
  await cycle.getByRole("button",{name:"Bắt đầu theo dõi Cross"}).click();
  await drill.getByRole("button",{name:"Mở bài luyện Cross"}).click();
  for(let i=0;i<10;i++){
    await drill.getByRole("button",{name:"Bắt đầu Cross"}).click({timeout:30_000});
    await page.waitForTimeout(150);
    await drill.getByRole("button",{name:"Dừng Cross"}).click();
    await drill.getByRole("button",{name:"Lưu Cross đúng"}).click();
    if(i<9) await drill.getByRole("button",{name:"Đề trộn mới"}).click();
  }
  await expect(cycle.getByText(/10\/10 lượt Cross đúng/)).toBeVisible();
  expect(await countSolves()).toBe(5);
  expect(await page.evaluate(()=> document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
  await cycle.getByRole("button",{name:"Bắt đầu đo lại Cross"}).click();
  const setup=page.getByRole("dialog",{name:"Thiết lập luyện từ Coach"});
  await expect(setup).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem("cfop-timer-event"))).toBe("222");
  await setup.getByRole("button",{name:"Áp dụng thiết lập"}).click();
  await expect(page.getByText(/Ghi mốc CFOP đang bật/)).toBeVisible();
  for(let i=0;i<5;i++){
    await expect(page.locator(".cfop-digits-text")).toBeVisible();
    await page.keyboard.press("Space");
    for(const phase of ["Cross","F2L","OLL"]){
      await expect(page.getByRole("button",{name:`Xong ${phase}`})).toBeVisible();
      await page.waitForTimeout(120);
      await page.keyboard.press("KeyS");
    }
    await page.waitForTimeout(150);
    await page.keyboard.press("Space");
    await expect.poll(countSolves).toBe(6+i);
  }
  await page.goto("/coach");
  await expect(cycle.getByText(/Cross \(ghi mốc thủ công\): trước/)).toBeVisible();
  await expect(cycle.getByText(/không chứng minh bài luyện gây cải thiện/)).toBeVisible();
  expect(await countSolves()).toBe(10);
});
