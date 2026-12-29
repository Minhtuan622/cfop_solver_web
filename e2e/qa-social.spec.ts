import { expect, test, type Page } from "@playwright/test";
import { Fail, mockTrpc } from "./helpers/mockTrpc";

/** Google, Facebook giả: script bị chặn, người dùng hủy, máy chủ từ chối, thành công. Cần VITE_GOOGLE_CLIENT_ID và VITE_FACEBOOK_APP_ID giả. */
const account = { id: 802, email: "a@example.test", displayName: "Tài khoản thử", bio: "", avatarUrl: "", goalMs: null, wcaId: null, isAdmin: false, createdAt: "2026-08-27T00:00:00.000Z", lastSignedIn: "2026-08-27T00:00:00.000Z" };
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

const google = `window.google={accounts:{id:{initialize(o){window.__cb=o.callback},prompt(l){window.__prompt=l;l&&setTimeout(()=>window.__mode==='cancel'?l({isNotDisplayed:()=>false,isSkippedMoment:()=>true}):window.__cb({credential:'gia'}),50)},renderButton(p){p.innerHTML='<button type="button">Google dự phòng</button>'}}}};`;
const facebook = `window.FB={init(){},login(cb){setTimeout(()=>cb(window.__mode==='cancel'?{authResponse:null}:{authResponse:{accessToken:'gia'}}),50)}};window.fbAsyncInit&&window.fbAsyncInit();`;

async function open(page: Page, state: { me: unknown; script: "ok" | "blocked"; reply: unknown }) {
  await mockTrpc(page, name => {
    if (name === "cfopAccount.me") return state.me;
    if (/googleConfigured|facebookConfigured/.test(name)) return true;
    if (name === "cfopAccount.wca.loginStatus") return { configured: true };
    if (name === "cfopAccount.googleLogin" || name === "cfopAccount.facebookLogin") {
      if (state.reply instanceof Fail) return state.reply;
      state.me = account;
      return account;
    }
    if (name === "cfopAccount.wca.startLogin") return state.reply instanceof Fail ? state.reply : { url: "/profile?wca=login" };
    if (name === "feed.saved") return { posts: [], nextCursor: null };
    return undefined;
  });
  await page.route("https://accounts.google.com/**", route => (state.script === "blocked" ? route.abort() : route.fulfill({ contentType: "text/javascript", body: google })));
  await page.route("https://connect.facebook.net/**", route => (state.script === "blocked" ? route.abort() : route.fulfill({ contentType: "text/javascript", body: facebook })));
  await page.goto("/community/saved");
  await page.getByRole("main").getByRole("button", { name: "Đăng nhập", exact: true }).click();
  return page.getByRole("dialog");
}

for (const provider of ["Google", "Facebook"]) {
  test(`${provider}: script bị chặn thì nói rõ, bấm lại tải được`, async ({ page }) => {
    const state = { me: null as unknown, script: "blocked" as "ok" | "blocked", reply: null as unknown };
    const dialog = await open(page, state);
    const button = dialog.getByRole("button", { name: `Đăng nhập nhanh với ${provider}` });
    await button.click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(button).toBeEnabled();
    state.script = "ok";
    await button.click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/community\/saved$/);
    await expect(page.getByText("Chưa lưu bài nào")).toBeVisible();
  });

  test(`${provider}: người dùng hủy thì nút dùng lại được`, async ({ page }) => {
    await page.addInitScript(() => { (window as unknown as { __mode: string }).__mode = "cancel"; });
    const dialog = await open(page, { me: null, script: "ok", reply: null });
    const button = dialog.getByRole("button", { name: `Đăng nhập nhanh với ${provider}` });
    await button.click();
    await expect(button).toBeEnabled();
    await expect(dialog).toBeVisible();
  });

  test(`${provider}: máy chủ từ chối thì báo lỗi và bấm lại được`, async ({ page }) => {
    const state = { me: null as unknown, script: "ok" as const, reply: new Fail("UNAUTHORIZED", 401, `Không thể xác thực tài khoản ${provider}. Hãy thử lại.`) as unknown };
    const dialog = await open(page, state);
    const button = dialog.getByRole("button", { name: `Đăng nhập nhanh với ${provider}` });
    await button.click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(button).toBeEnabled();
    state.reply = null;
    await button.click();
    await expect(dialog).toHaveCount(0);
  });
}

test("WCA: máy chủ lỗi thì báo trong hộp; thành công quay về đúng mục đang mở", async ({ page }) => {
  const state = { me: null as unknown, script: "ok" as const, reply: new Fail("INTERNAL_SERVER_ERROR", 500) as unknown };
  const dialog = await open(page, state);
  await dialog.getByRole("button", { name: "Đăng nhập bằng WCA" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  state.reply = null;
  state.me = null;
  await page.route("**/profile?wca=login", async route => { state.me = account; await route.fallback(); });
  await dialog.getByRole("button", { name: "Đăng nhập bằng WCA" }).click();
  await expect(page).toHaveURL(/\/community\/saved$/);
});
