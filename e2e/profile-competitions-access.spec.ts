import { expect, test, type Page } from "@playwright/test";

const hiddenPanelLayout = JSON.stringify({ profile: { desk: {
  columns: [{ span: 4, ids: ["account"] }, { span: 8, ids: ["stats", "progress", "study", "sync", "posts"] }],
  hidden: ["competitions"],
} } });

async function mockAccount(page: Page, linked: boolean) {
  const account = {
    id: 701, email: "navigation@example.test", displayName: "Navigation test", bio: "", avatarUrl: "",
    goalMs: null, wcaId: linked ? "2020TEST01" : null,
    createdAt: "2026-08-27T00:00:00.000Z", lastSignedIn: "2026-08-27T00:00:00.000Z",
  };
  // Only local fixture responses: no requests to a real account or WCA.
  await page.route("**/api/trpc/**", async route => {
    const names = decodeURIComponent(new URL(route.request().url()).pathname.replace("/api/trpc/", "")).split(",");
    const result = (name: string): unknown => {
      if (name === "cfopAccount.me") return account;
      // An infinite feed page must be a page object, not null: otherwise TanStack's
      // getNextPageParam crashes on nextCursor and the app-level error boundary removes navigation.
      if (name === "feed.account") return { posts: [], nextCursor: null };
      if (name === "social.profile") return {
        ...account, self: true, limited: false, isPrivate: false, canMessage: false,
        counts: { followers: 0, following: 0, friends: 0 }, mutual: null,
        relation: { following: false, followPending: false, followsYou: false, friend: false, requestSent: false, requestReceived: false, blockedByMe: false, blockedByThem: false },
      };
      if (name === "cfopAccount.wca.profile") return linked ? {
        wcaId: account.wcaId, name: account.displayName, countryName: "Vietnam", countryIso2: "VN", avatarUrl: null,
        profileUrl: `https://www.worldcubeassociation.org/persons/${account.wcaId}`,
        competitionCount: 0, totalSolves: 0, medals: { gold: 0, silver: 0, bronze: 0, total: 0 },
        records: { national: 0, continental: 0, world: 0, total: 0 }, personalRecords: [],
      } : null;
      if (name === "awards.forAccount" || name === "podium.badges") return [];
      if (name === "cfopAccount.wca.oauthStatus") return { configured: false };
      if (name === "cfopAccount.wca.myCompetitions") return { upcoming: [], past: { items: [], total: 0 } };
      if (name === "cfopAccount.cloudState.save") return { revision: 1, updatedAt: "2026-08-27T00:00:00.000Z" };
      if (name === "chat.unreadCount" || name === "notifications.unreadCount") return 0;
      if (name === "chat.conversations" || name === "alerts.feed" || name === "notifications.list") return [];
      return null;
    };
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(names.map(name => ({ result: { data: { json: result(name) } } }))) });
  });
  await page.route("**/api/chat/events", route => route.fulfill({ status: 204 }));
}

const layouts = [
  { width: 320, height: 640, touch: true, phone: true, vi: true, linked: false },
  { width: 844, height: 390, touch: true, phone: true, vi: true, linked: false },
  { width: 820, height: 1180, touch: true, phone: false, vi: false, linked: true },
  { width: 1440, height: 900, touch: false, phone: false, vi: false, linked: true },
] as const;

for (const device of layouts) {
  test.describe(`My competitions ${device.width}×${device.height}`, () => {
    test.use({ viewport: { width: device.width, height: device.height }, isMobile: device.touch, hasTouch: device.touch });
    test("finds the exact view from the profile in three actions without resetting a layout", async ({ page }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", error => pageErrors.push(error.message));
      await mockAccount(page, device.linked);
      await page.addInitScript(({ language, layout }) => {
        localStorage.setItem("cfop-language", language);
        localStorage.setItem("cfop-layout-v1", layout);
        localStorage.setItem("cfop-tablet-nav-position", "right");
      }, { language: device.vi ? "vi" : "en", layout: hiddenPanelLayout });
      const assertDashboardReady = async () => {
        // Wait for the signed-in dashboard's actual feed to settle, not merely the navbar.
        await expect(page.getByText(device.vi ? "Bạn chưa có bài nào" : "You haven't posted yet", { exact: true })).toBeVisible();
        await expect(page.getByRole("heading", { name: device.vi ? "Đã xảy ra lỗi không mong muốn." : "An unexpected error occurred." })).toHaveCount(0);
        expect(pageErrors).toEqual([]);
      };
      await page.goto("/profile");
      await assertDashboardReady();
      if (!device.touch) {
        await expect(page.locator("[data-desk-layout]")).toBeVisible();
        await expect(page.getByRole("heading", { name: "My competitions", exact: true })).toHaveCount(0);
      }
      const label = device.vi ? "Giải của tôi" : "My competitions";
      const opener = page.getByRole("button", {
        name: device.phone ? "Thêm" : device.vi ? "Tìm tính năng" : "Find a feature", exact: true,
      });
      const openFinder = async () => {
        if (device.touch) await opener.tap();
        else { await opener.focus(); await page.keyboard.press("Enter"); }
        const catalogue = page.locator("[data-feature-finder]");
        await catalogue.getByRole("searchbox").fill(device.vi ? "giai cua toi wca" : "my competitions wca");
        const result = catalogue.getByRole("link", { name: label, exact: true });
        await expect(result).toHaveAttribute("href", "/profile?view=competitions");
        await expect(catalogue.getByRole("link")).toHaveCount(1);
        if (device.touch) await result.tap();
        else await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/\/profile\?view=competitions$/);
        await expect(page.getByRole("heading", { name: label, level: 1 })).toBeVisible();
        await expect(catalogue).toBeHidden();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
      };
      await openFinder();
      if (device.linked) {
        await expect(page.getByRole("heading", { name: /^Upcoming/ })).toBeVisible();
        await expect(page.getByRole("heading", { name: /^Attended/ })).toBeVisible();
      } else {
        await expect(page.getByText("Chưa liên kết WCA ID")).toBeVisible();
        const prerequisite = page.getByRole("link", { name: "Mở hồ sơ để liên kết WCA ID" });
        await expect(prerequisite).toHaveAttribute("href", "/profile");
        expect((await prerequisite.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      expect(await page.evaluate(() => localStorage.getItem("cfop-layout-v1"))).toBe(hiddenPanelLayout);
      await page.goBack();
      await expect(page).toHaveURL(/\/profile$/);
      await assertDashboardReady();
      if (!device.touch) await expect(page.locator("[data-desk-layout]")).toBeVisible();
      if (device.touch) await openFinder();
      else {
        const accountMenu = page.getByRole("button", { name: "Account and preferences" });
        await accountMenu.click();
        const competitionLink = page.getByRole("menuitem", { name: "My competitions" });
        await expect(competitionLink).toHaveAttribute("href", "/profile?view=competitions");
        await competitionLink.click();
        await expect(page).toHaveURL(/\/profile\?view=competitions$/);
        await expect(page.getByRole("heading", { name: label, level: 1 })).toBeVisible();
      }
      if (!device.touch) {
        await page.getByRole("link", { name: "Back to profile" }).click();
        await expect(page).toHaveURL(/\/profile$/);
        await page.goto("/profile#wca-competitions");
        await expect(page.getByRole("heading", { name: label, level: 1 })).toBeVisible();
      }
      expect(await page.evaluate(() => localStorage.getItem("cfop-layout-v1"))).toBe(hiddenPanelLayout);
      expect(pageErrors).toEqual([]);
    });
  });
}
