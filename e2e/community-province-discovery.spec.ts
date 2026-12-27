import { expect, test, type Page } from "@playwright/test";

const relation = {
  following: false, followPending: false, followsYou: false, friend: false,
  requestSent: false, requestReceived: false, blockedByMe: false, blockedByThem: false,
};
const account = {
  id: 701, email: "province-fixture@example.test", displayName: "Community fixture", bio: "", avatarUrl: "",
  goalMs: null, wcaId: null, createdAt: "2026-08-27T00:00:00.000Z", lastSignedIn: "2026-08-27T00:00:00.000Z",
};
const general = { id: 702, displayName: "General demo", avatarUrl: "", wcaId: null, isPrivate: false, relation,
  mutualFriends: 0, reasons: [{ kind: "group", groupId: 1, name: "Example group", count: 1 }] };
const nearby = { id: 703, displayName: "Province demo", avatarUrl: "", wcaId: null, isPrivate: false, relation,
  mutualFriends: 2, reasons: [{ kind: "province", province: "ha-noi" }] };

async function fixtures(page: Page, optedIn: boolean, signedIn = true) {
  const checks = { provinceCalls: 0, locationInputs: [] as unknown[], privacyMutations: 0, friendMutations: 0 };
  // All account and community data are local test fixtures; no real mutations or outreach.
  await page.route("**/api/trpc/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const rawInput = request.method() === "POST" ? request.postData() : url.searchParams.get("input");
    const input = rawInput ? JSON.parse(rawInput) : {};
    const names = decodeURIComponent(url.pathname.replace("/api/trpc/", "")).split(",");
    const result = (name: string, index: number): unknown => {
      const operation = input?.[String(index)] ?? input;
      const value = operation?.json;
      if (name === "cfopAccount.me") return signedIn ? account : null;
      if (name === "daily.today") return { dateKey: account.createdAt.slice(0, 10), weekStart: "2026-08-24", events: [] };
      if (name === "push.config") return { enabled: false, publicKey: null, native: { android: false, ios: false } };
      if (name === "cfopAccount.background.get") return { updatedAt: null, image: null };
      if (name === "cfopAccount.sessions.list") return { sessions: [], currentDeviceType: null };
      if (name === "cfopAccount.identities" || name === "notifications.list") return [];
      if (name === "cfopAccount.wca.oauthStatus") return { configured: false };
      if (name === "cfopAccount.googleConfigured" || name === "cfopAccount.facebookConfigured") return false;
      if (name === "cfopAccount.cloudState.save") return { revision: 1, updatedAt: account.createdAt };
      if (name === "social.overview") return { incomingFriendRequests: [], followRequests: [], friends: [], outgoingFriendRequests: [], following: [], followers: [] };
      if (name === "social.suggestions") return [general];
      if (name === "social.provinceSuggestions") {
        checks.provinceCalls++;
        // tRPC batches may include unrelated queries. Inspect only this void-input operation.
        checks.locationInputs.push(value);
        return optedIn ? { viewerId: account.id, status: "ready", people: [nearby] } : { viewerId: account.id, status: "unavailable", people: [] };
      }
      if (name === "social.privacy") return { province: "", isPrivate: true, messagePolicy: "friends", activityVisibility: "everyone", autoPostAchievements: false };
      if (name === "social.updatePrivacy") checks.privacyMutations++;
      if (name === "social.sendFriendRequest") checks.friendMutations++;
      if (name === "friends.leaderboard") return { eventId: value?.eventId ?? "333", type: value?.type ?? "single", rows: [], friendCount: 0 };
      if (name === "chat.unreadCount" || name === "notifications.unreadCount") return 0;
      if (name === "chat.conversations" || name === "alerts.feed" || name === "social.blocked" || name === "friends.invites") return [];
      return null;
    };
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(names.map((name, index) => ({ result: { data: { json: result(name, index) } } }))) });
  });
  await page.route("**/api/chat/events", route => route.fulfill({ status: 204 }));
  return checks;
}

for (const device of [
  { width: 320, height: 640, touch: true, phone: true, vi: true, optedIn: true },
  { width: 844, height: 390, touch: true, phone: true, vi: true, optedIn: false },
  { width: 820, height: 1180, touch: true, phone: false, vi: false, optedIn: true },
  { width: 1440, height: 900, touch: false, phone: false, vi: false, optedIn: false },
] as const) {
  test.describe(`Province discovery ${device.width}×${device.height}`, () => {
    test.use({ viewport: { width: device.width, height: device.height }, hasTouch: device.touch, isMobile: device.touch });

    test("finds same-province suggestions in three actions, without enabling privacy or contacting people", async ({ page }) => {
      const checks = await fixtures(page, device.optedIn);
      const pageErrors: string[] = [];
      page.on("pageerror", error => pageErrors.push(error.message));
      await page.addInitScript(language => {
        localStorage.setItem("cfop-language", language);
        localStorage.setItem("cfop-tablet-nav-position", "right");
      }, device.vi ? "vi" : "en");
      await page.goto("/");
      const opener = page.getByRole("button", {
        name: device.phone ? "Thêm" : device.vi ? "Tìm tính năng" : "Find a feature", exact: true,
      });
      const activate = async (control: ReturnType<Page["getByRole"]>) => {
        if (device.touch) await control.tap();
        else {
          await control.focus();
          await page.keyboard.press("Enter");
        }
      };
      await activate(opener); // Action 1
      const friends = page.locator("[data-feature-finder]").getByRole("link", { name: device.vi ? "Bạn bè" : "Friends", exact: true });
      await activate(friends); // Action 2
      await expect(page).toHaveURL(/\/community\/friends$/);
      const filter = page.getByRole("button", { name: device.vi ? "Cùng tỉnh/thành" : "Same province/city", exact: true });
      const all = page.getByRole("button", { name: device.vi ? "Tất cả gợi ý" : "All suggestions", exact: true });
      await expect(filter).toHaveAttribute("aria-pressed", "false");
      await expect(page.getByText("General demo")).toBeVisible();
      expect(checks.provinceCalls).toBe(0);
      const box = (await filter.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
      await activate(filter); // Action 3
      await expect(filter).toHaveAttribute("aria-pressed", "true");
      await expect.poll(() => checks.provinceCalls).toBeGreaterThan(0);
      await expect(page.getByText("General demo")).toHaveCount(0);
      if (device.optedIn) {
        const person = page.getByRole("link", { name: /Province demo/ });
        await expect(person).toHaveAttribute("href", "/community/u/703");
        await expect(page.getByText(device.vi ? /Cùng ở Hà Nội/ : /Also in Hà Nội/)).toBeVisible();
        await expect(page.getByRole("button", { name: device.vi ? "Kết bạn" : "Add friend", exact: true })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
      } else {
        const privacy = page.getByRole("link", { name: device.vi ? "Mở cài đặt riêng tư" : "Open Privacy settings" });
        await expect(privacy).toHaveAttribute("href", "/settings?group=privacy");
        await expect(page.getByText("Province demo")).toHaveCount(0);
        expect((await privacy.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
        await activate(privacy);
        await expect(page).toHaveURL(/\/settings\?group=privacy$/);
        // Verify the actual privacy form hydrated before returning; no mutation is needed.
        await expect(page.locator("#privacy-province")).toBeVisible();
        await page.goBack();
        await expect(page).toHaveURL(/\/community\/friends$/);
      }
      await expect(all).toBeVisible();
      await activate(all);
      await expect(page.getByText("General demo")).toBeVisible();
      expect(checks.locationInputs.length).toBeGreaterThan(0);
      expect(checks.locationInputs.every(input => input === undefined || input === null)).toBe(true);
      expect(checks.privacyMutations).toBe(0);
      expect(checks.friendMutations).toBe(0);
      expect(pageErrors).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
    });
  });
}

test("guest cannot activate province discovery from the Friends route", async ({ page }) => {
  const checks = await fixtures(page, false, false);
  await page.goto("/community/friends");
  await expect(page.getByRole("button", { name: "Đăng nhập", exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Cùng tỉnh/thành" })).toHaveCount(0);
  expect(checks.provinceCalls).toBe(0);
});
