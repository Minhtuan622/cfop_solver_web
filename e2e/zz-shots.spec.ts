import { test, type Page } from "@playwright/test";

const off = ["rooms"];
const account = { id: 1, email: "ban@example.com", displayName: "Tuấn", bio: "", avatarUrl: null, goalMs: null, wcaId: null, createdAt: "2026-09-01T00:00:00.000Z", lastSignedIn: "2027-01-01T00:00:00.000Z", isAdmin: true };
const features = ["signup", "community", "chat", "rooms", "daily", "podium", "awards"].map(feature => ({ feature, enabled: !off.includes(feature), updatedAt: null }));
const permissions = { accountId: 1, email: account.email, mine: [{ email: account.email, via: ["primary", "google"] }], holders: [{ email: account.email, accounts: [{ id: 1, displayName: "Tuấn", via: ["primary", "google"] }] }] };

async function mock(page: Page) {
  await page.route("**/api/trpc/**", async route => {
    const names = decodeURIComponent(new URL(route.request().url()).pathname.replace("/api/trpc/", "")).split(",");
    const result = (name: string): unknown => {
      if (name === "cfopAccount.me") return account;
      if (name === "features.disabled") return off;
      if (name === "admin.features") return features;
      if (name === "admin.permissions") return permissions;
      if (name === "admin.openCount") return { count: 0 };
      if (name === "chat.unreadCount" || name === "notifications.unreadCount") return 0;
      if (["chat.conversations", "alerts.feed", "notifications.list"].includes(name)) return [];
      return null;
    };
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(names.map(name => ({ result: { data: { json: result(name) } } }))) });
  });
  await page.route("**/api/chat/events", route => route.fulfill({ status: 204 }));
}

for (const [device, viewport] of [["dien-thoai", { width: 390, height: 844 }], ["may-tinh", { width: 1280, height: 800 }]] as const) {
  for (const [name, path] of [["tinh-nang", "/admin?tab=features"], ["quyen", "/admin?tab=access"], ["tam-tat", "/rooms"]] as const) {
    test(`${device} ${name}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport, locale: "vi-VN", hasTouch: device === "dien-thoai", isMobile: device === "dien-thoai" });
      const page = await context.newPage();
      await mock(page);
      await page.goto(`http://127.0.0.1:3000${path}`);
      await page.waitForTimeout(3500);
      await page.screenshot({ path: `shots/${device}-${name}.jpg`, type: "jpeg", quality: 60 });
      await context.close();
    });
  }
}
