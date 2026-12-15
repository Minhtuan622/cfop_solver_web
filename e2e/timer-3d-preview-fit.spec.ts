import { expect, test, type Locator } from "@playwright/test";

async function previewFill(host: Locator) {
  return host.evaluate(node => {
    const canvas = node.querySelector("canvas");
    if (!canvas) return null;
    const copy = document.createElement("canvas");
    copy.width = canvas.width;
    copy.height = canvas.height;
    const copyContext = copy.getContext("2d");
    if (!copyContext) return null;
    copyContext.drawImage(canvas, 0, 0);
    const { data } = copyContext.getImageData(0, 0, copy.width, copy.height);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < copy.height; y += 1) {
      for (let x = 0; x < copy.width; x += 1) {
        if (data[(y * copy.width + x) * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    return {
      width: (maxX - minX + 1) / copy.width,
      height: (maxY - minY + 1) / copy.height,
    };
  });
}

test("mô hình 3D trên Timer lấp đầy khung và cuộn chuột không thu phóng", async ({
  page,
}) => {
  await page.goto("/timer");
  const host = page.getByRole("img", { name: "Mô hình 3×3×3 3D" });
  await expect(host).toBeVisible({ timeout: 45_000 });
  await expect(host.locator("canvas")).toBeVisible({ timeout: 45_000 });

  const boxes = await host.evaluate(node => {
    const card = node.closest(".rounded-card");
    if (!card) return null;
    const hostBox = node.getBoundingClientRect();
    const cardBox = card.getBoundingClientRect();
    return {
      hostWidth: hostBox.width,
      hostHeight: hostBox.height,
      cardWidth: cardBox.width,
      cardHeight: cardBox.height,
    };
  });
  expect(boxes).not.toBeNull();
  expect(boxes!.hostWidth).toBeGreaterThan(boxes!.cardWidth - 24);
  expect(boxes!.hostHeight).toBeGreaterThan(boxes!.cardHeight - 24);

  await expect
    .poll(async () => (await previewFill(host))?.width ?? 0, {
      timeout: 45_000,
    })
    .toBeGreaterThan(0.6);
  const beforeWheel = await previewFill(host);
  expect(beforeWheel!.height).toBeGreaterThan(0.6);

  // Trên máy tính trang cuộn bên trong main thay vì cửa sổ, và có trang vừa khít một màn hình nên không còn gì để cuộn.
  // Vì vậy đo tổng vị trí cuộn của cửa sổ và mọi khung cuộn bao quanh khung 3D, và luôn kiểm tra cú lăn chuột không bị chặn.
  const scrollState = () =>
    host.evaluate(element => {
      let total = window.scrollY;
      let canScroll = document.documentElement.scrollHeight > window.innerHeight + 1;
      for (let node = element.parentElement; node; node = node.parentElement) {
        const overflow = getComputedStyle(node).overflowY;
        if ((overflow === "auto" || overflow === "scroll") && node.scrollHeight > node.clientHeight + 1) {
          canScroll = true;
          total += node.scrollTop;
        }
      }
      return { total, canScroll };
    });
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    document.querySelectorAll<HTMLElement>("[data-page-scroll]").forEach(element => element.scrollTo(0, 0));
    (window as unknown as { __wheelBlocked?: boolean }).__wheelBlocked = false;
    document.addEventListener("wheel", event => {
      if (event.defaultPrevented) (window as unknown as { __wheelBlocked?: boolean }).__wheelBlocked = true;
    });
  });
  const box = await host.boundingBox();
  expect(box).not.toBeNull();
  const beforeScroll = await scrollState();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(400);
  const afterScroll = await scrollState();
  expect(await page.evaluate(() => (window as unknown as { __wheelBlocked?: boolean }).__wheelBlocked)).toBe(false);
  if (beforeScroll.canScroll) expect(afterScroll.total).toBeGreaterThan(beforeScroll.total);

  const afterWheel = await previewFill(host);
  expect(afterWheel).not.toBeNull();
  expect(Math.abs(afterWheel!.width - beforeWheel!.width)).toBeLessThan(0.05);
  expect(Math.abs(afterWheel!.height - beforeWheel!.height)).toBeLessThan(0.05);
});
