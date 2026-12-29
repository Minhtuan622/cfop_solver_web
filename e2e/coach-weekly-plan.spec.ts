import { expect, test } from "@playwright/test";

test("Coach weekly priority follows actual goal samples without counting an opened drill", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/coach");
  const plan=page.getByRole("region",{name:"Việc ưu tiên tuần này"});
  await expect(plan.getByText(/Ghi thêm 5 lượt 3×3 đầy đủ hợp lệ/)).toBeVisible();
  await page.getByRole("button",{name:"Sub-15",exact:true}).click();
  await expect(plan.getByText(/Mục tiêu Sub-15: còn 10 lượt/)).toBeVisible();
  await page.reload();
  await expect(plan.getByText(/Mục tiêu Sub-15: còn 10 lượt/)).toBeVisible();
  // Chưa có dữ liệu nên bài chuyên sâu đang gấp: mở ra trước.
  await page.getByText("Bài luyện chuyên sâu (tùy chọn)").click();
  await page.getByRole("button",{name:"Bắt đầu theo dõi Cross"}).click();
  await expect(plan.getByText(/Vòng Cross thiếu mốc nền cùng phương pháp/)).toBeVisible();
  const before=await page.evaluate(()=>localStorage.getItem("cfop-solve-history-v1"));
  await page.getByRole("button",{name:"Mở bài luyện Cross"}).click();
  await expect(page.getByRole("button",{name:"Bắt đầu Cross"})).toBeVisible({timeout:30000});
  await page.getByRole("button",{name:"Đóng bài luyện"}).click();
  await expect(plan.getByText(/Vòng Cross thiếu mốc nền cùng phương pháp/)).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem("cfop-solve-history-v1"))).toBe(before);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
});
