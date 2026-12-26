import { expect, test } from "@playwright/test";

const account = {
  id: 42, email: "dock@example.test", displayName: "Dock Test", bio: "", avatarUrl: "",
  goalMs: null, wcaId: null, createdAt: "2026-08-27T00:00:00.000Z", lastSignedIn: "2026-08-27T00:00:00.000Z",
};
const conversation = {
  id: 7, kind: "direct", groupName: null, person: { id: 43, displayName: "Bạn luyện", avatarUrl: null },
  lastMessage: null, unread: 2, muted: false,
};

test("desktop guest does not request the chat dock; sign-in mounts it and sign-out removes it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  let signedIn = false;
  await page.addInitScript(() => localStorage.setItem("cfop-chat-dock", JSON.stringify([{ conversationId: 7, minimized: true }])));
  // Account and chat are isolated local fixtures, not real account mutations.
  await page.route("**/api/trpc/**", async route => {
    const names = decodeURIComponent(new URL(route.request().url()).pathname.replace("/api/trpc/", "")).split(",");
    const resultFor = (name: string): unknown => {
      if (name === "cfopAccount.me") return signedIn ? account : null;
      if (name === "cfopAccount.login") { signedIn = true; return account; }
      if (name === "cfopAccount.logout") { signedIn = false; return { success: true }; }
      if (name === "cfopAccount.cloudState.save") return { revision: 1, updatedAt: "2026-08-27T00:00:00.000Z" };
      if (name === "chat.conversations") return [conversation];
      if (name === "chat.unreadCount") return 1;
      if (name === "notifications.unreadCount") return 0;
      return null;
    };
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(names.map(name => ({ result: { data: { json: resultFor(name) } } }))) });
  });
  await page.route("**/api/chat/events", route => route.fulfill({ status: 204 }));
  const dockRequests: string[] = [];
  page.on("request", request => {
    if (/\/ChatDock(?:\.tsx|-[^/]+\.js)$/.test(new URL(request.url()).pathname)) dockRequests.push(request.url());
  });

  await page.goto("/");
  const menu = page.getByRole("button", { name: "Tài khoản và tùy chọn" });
  await expect(menu).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(dockRequests).toEqual([]);
  await expect(page.locator("[data-chat-dock]")).toHaveCount(0);

  await menu.click();
  await page.getByRole("menuitem", { name: "Đăng nhập", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill(account.email);
  await dialog.getByLabel("Mật khẩu").fill("E2E-password-2026");
  await dialog.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect.poll(() => dockRequests.length).toBeGreaterThan(0);
  const dock = page.locator("[data-chat-dock]");
  await expect(dock.getByRole("button", { name: "Mở trò chuyện với Bạn luyện" })).toBeVisible();
  await expect(dock.getByText("2", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tin nhắn, 1 cuộc trò chuyện chưa xem" })).toBeVisible();

  // The phone uses the Messages page, never the floating desktop dock.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(dock).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(dock.getByRole("button", { name: "Mở trò chuyện với Bạn luyện" })).toBeVisible();
  await menu.click();
  await page.getByRole("menuitem", { name: "Đăng xuất", exact: true }).click();
  await expect(dock).toHaveCount(0);
});
