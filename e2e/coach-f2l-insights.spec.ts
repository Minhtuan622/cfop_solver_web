import { expect, test } from "@playwright/test";
import { f2lEntries } from "../client/src/features/coach/lib/coachF2LInsights.fixtures";

for(const width of [390,768,1280]){
  test(`Measured F2L last case and exact review at ${width}px`,async({page})=>{
    await page.setViewportSize({width,height:844});
    await page.addInitScript(entries=>{
      localStorage.setItem("cfop-language","vi");
      localStorage.setItem("cfop-solve-history-v1",JSON.stringify(entries));
    },f2lEntries(Date.now()));
    await page.goto("/coach");
    const card=page.getByRole("region",{name:"Nhịp ghép cặp và case F2L cuối"});
    const review=card.getByRole("link",{name:"Ôn case F2L-04-BL"});
    await expect(review).toBeVisible();
    await expect(card.getByText(/9\/9 trace có bốn mốc slot riêng rõ ràng · 9 case cuối/)).toBeVisible();
    expect((await review.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
    await review.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/learn\/review\?lane=cfop&case=F2L-04-BL$/);
    await expect(page.getByRole("heading",{name:/^F2L 04.*BL/})).toBeVisible();
  });
}
