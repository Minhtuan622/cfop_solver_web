import { expect, test, type BrowserContext } from "@playwright/test";

const tag = "cfop_333_oll_26";
const topicHref = `/community/tag/${tag}`;
const compHref = "/community/g/5/comps/7";
const account = { id: 731, email: "fixture@example.test", displayName: "Fixture", avatarUrl: "", bio: "", goalMs: null, wcaId: null, isPrivate: true };
const competition = {
  id: 7, groupId: 5, groupName: "Club fixture", groupJoinPolicy: "invite", canManage: true,
  name: "Competition fixture", heldOn: "2026-12-27",
  events: [{ eventId: "333", format: "ao5" }, { eventId: "222", format: "mo3" }],
  competitors: [{ id: 11, name: "Fixture participant" }],
  results: [{ competitorId: 11, eventId: "222", attempts: [{ ms: 0, penalty: "DNS" }, null, null] }],
};
async function fixture(context: BrowserContext, signedIn: boolean, compData = competition) {
  const reads: unknown[] = [];
  const posts: unknown[] = [];
  const compWrites: string[] = [];
  await context.route("**/api/trpc/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const names = decodeURIComponent(url.pathname.replace("/api/trpc/", "")).split(",");
    const raw = request.method() === "POST" ? request.postData() : url.searchParams.get("input");
    const inputs = raw ? JSON.parse(raw) : {};
    const results = names.map((name, index) => {
      const input = (inputs[String(index)] ?? inputs)?.json;
      // No authorized participant records for invite-only guests.
      if (name === "groupComps.get" && !signedIn) return { error: { json: { message: "Nhóm này chỉ thành viên mới xem được.", code: -32003, data: { code: "FORBIDDEN", httpStatus: 403 } } } };
      let json: unknown = null;
      if (name === "cfopAccount.me") json = signedIn ? account : null;
      if (name === "feed.tag") { reads.push(input); json = { posts: [], nextCursor: null }; }
      if (name === "feed.create") { posts.push(input); json = { id: 123 }; }
      if (name === "groupComps.get") json = compData;
      if (name.startsWith("groupComps.") && request.method() === "POST") compWrites.push(name);
      if (name === "cfopAccount.cloudState.save") json = { revision: 1, updatedAt: "2026-12-27T00:00:00.000Z" };
      if (name === "cfopAccount.background.get") json = { updatedAt: null, image: null };
      if (name === "push.config") json = { enabled: false, publicKey: null, native: { android: false, ios: false } };
      if (name === "notifications.unreadCount" || name === "chat.unreadCount") json = 0;
      if (["notifications.list", "chat.conversations", "alerts.feed"].includes(name)) json = [];
      return { result: { data: { json } } };
    });
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(results) });
  });
  await context.route("**/api/chat/events", route => route.fulfill({ status: 204 }));
  await context.addInitScript(() => {
    localStorage.setItem("cfop-language", "en");
    localStorage.setItem("cfop-feed-draft:731:home", JSON.stringify({ text: "unrelated draft", mentions: [] }));
    const target = window as Window & { copiedResults?: string[] };
    target.copiedResults = [];
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => { target.copiedResults!.push(text); } } });
  });
  return { reads, posts, compWrites };
}

for (const device of [
  { width: 320, height: 640, touch: true },
  { width: 820, height: 1180, touch: true },
  { width: 1440, height: 900, touch: false },
]) {
  test.describe(`${device.width}×${device.height} community`, () => {
    test.use({ viewport: { width: device.width, height: device.height }, hasTouch: device.touch, isMobile: device.touch });
    test("case discussion is one action from the exact review case and only posts deliberate text", async ({ page, context }) => {
      const state = await fixture(context, true);
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto("/learn/review?lane=cfop&family=oll&case=OLL-26");
      const link = page.getByRole("link", { name: "Discuss OLL-26 (new tab)" });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", topicHref);
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const pending = context.waitForEvent("page");
      if (device.touch) await link.tap(); else { await link.focus(); await page.keyboard.press("Enter"); }
      const popup = await pending;
      popup.on("pageerror", error => errors.push(error.message));
      await expect(popup).toHaveURL(new RegExp(`${topicHref}$`));
      await expect(popup.getByRole("heading", { name: "Discuss OLL-26" })).toBeVisible();
      await expect(popup.getByText("No posts with this hashtag yet", { exact: true })).toBeVisible();
      expect(state.reads).toContainEqual(expect.objectContaining({ tag }));
      const editor = popup.getByRole("textbox", { name: "Write a new post" });
      await expect(editor).toHaveValue("");
      await expect(popup.getByText(/Visibility follows your account settings/)).toBeVisible();
      await editor.click();
      const post = popup.getByRole("button", { name: "Post", exact: true });
      await expect(post).toBeDisabled();
      await editor.fill("Recognition tip from fixture");
      expect(state.posts).toEqual([]);
      if (device.touch) expect((await post.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await post.click();
      await expect.poll(() => state.posts).toEqual([{ text: `#${tag} Recognition tip from fixture`, images: [], poll: null, solve: null, groupId: null, mentions: [] }]);
      await expect(editor).toHaveValue("");
      expect(await popup.evaluate(() => ({ opener: Boolean(window.opener), referrer: document.referrer }))).toEqual({ opener: false, referrer: "" });
      expect(await popup.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
      await popup.close();
      await expect(page).toHaveURL(/\/learn\/review\?lane=cfop&family=oll&case=OLL-26$/);
      await expect(link).toBeVisible();
      expect(errors).toEqual([]);
    });

    test("long competition name and five valid long attempts remain readable without overlap", async ({ page, context }) => {
      const name = "W".repeat(40);
      const state = await fixture(context, true, {
        ...competition,
        competitors: [{ id: 11, name }],
        results: [{ competitorId: 11, eventId: "333", attempts: Array.from({ length: 5 }, () => ({ ms: 7_198_000, penalty: "+2" })) }],
      });
      await page.goto(`${compHref}?view=results&event=333`);
      const row = page.locator("[data-standing-row]");
      await expect(row.locator("[data-standing-name]")).toHaveText(name);
      const attempts = row.locator("[data-standing-attempt]");
      await expect(attempts).toHaveCount(5);
      // Narrow rows wrap, so each attempt carries its number; sharing sits after the standings.
      await expect(attempts.nth(4)).toContainText("Attempt 5:");
      const share = page.getByRole("region", { name: "Share competition results" });
      expect((await share.boundingBox())!.y).toBeGreaterThan((await row.boundingBox())!.y);
      // Compare actual per-cell text and layout bounds, not only document overflow.
      expect(await row.evaluate(element => {
        const cells = Array.from(element.querySelectorAll<HTMLElement>("[data-standing-attempt]"));
        const person = element.querySelector<HTMLElement>("[data-standing-name]")!;
        const bounds = cells.map(cell => cell.getBoundingClientRect());
        return element.scrollWidth <= element.clientWidth + 2
          && person.scrollWidth <= person.clientWidth + 2
          && cells.every(cell => cell.scrollWidth <= cell.clientWidth + 2)
          && bounds.every((a, i) => bounds.slice(i + 1).every(b => Math.min(a.right, b.right) <= Math.max(a.left, b.left) + 1 || Math.min(a.bottom, b.bottom) <= Math.max(a.top, b.top) + 1));
      })).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
      expect(state.compWrites).toEqual([]);
    });

    test("manager opens read-only selected event and copies canonical link without a write", async ({ page, context }) => {
      const state = await fixture(context, true);
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(`${compHref}?event=222&private=not-in-link`);
      await expect(page.getByRole("heading", { name: "Competition fixture" })).toBeVisible();
      const add = page.getByRole("button", { name: "Add competitors" });
      await expect(add).toBeVisible();
      const preview = page.getByRole("link", { name: "Open read-only view" });
      await expect(preview).toHaveAttribute("href", `${compHref}?view=results&event=222`);
      expect((await preview.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      if (device.touch) await preview.tap(); else { await preview.focus(); await page.keyboard.press("Enter"); }
      await expect(page).toHaveURL(new RegExp(`${compHref}\\?view=results&event=222$`));
      await expect(add).toHaveCount(0);
      await expect(page.getByText("Fixture participant")).toBeVisible();
      await expect(page.getByText(/Invite-only group/)).toBeVisible();
      await expect(page.getByText(/Recorded 1\/3/)).toBeVisible();
      const copy = page.getByRole("button", { name: "Copy results link" });
      expect((await copy.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => (window as Window & { copiedResults?: string[] }).copiedResults)).toEqual([]);
      if (device.touch) await copy.tap(); else { await copy.focus(); await page.keyboard.press("Enter"); }
      await expect(page.getByText("Link copied.")).toBeVisible();
      expect(await page.evaluate(() => (window as Window & { copiedResults?: string[] }).copiedResults)).toEqual([`${new URL(page.url()).origin}${compHref}?view=results&event=222`]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
      await page.getByRole("link", { name: "Return to result entry" }).click();
      await expect(add).toBeVisible();
      expect(state.compWrites).toEqual([]);
      expect(errors).toEqual([]);
    });
  });
}

test("guest cannot post to the topic or read an invite-only result link", async ({ page, context }) => {
  const state = await fixture(context, false);
  await page.goto(topicHref);
  await expect(page.getByRole("button", { name: "Sign in to join the discussion" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Write a new post" })).toHaveCount(0);
  await page.goto(`${compHref}?view=results&event=222`);
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page.getByText("Fixture participant")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Copy results link" })).toHaveCount(0);
  expect(state.posts).toEqual([]);
  expect(state.compWrites).toEqual([]);
});
