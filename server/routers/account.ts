import { TRPCError } from "@trpc/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { configuredGoogleClientId, verifyGoogleIdToken } from "../services/googleAuth";
import { configuredFacebookApp, verifyFacebookAccessToken } from "../services/facebookAuth";
import { clearCfopAccountBrowserSession, createCfopAccountBrowserSession, currentSessionTokenHash, hashPassword, hashSessionToken, normalizeEmail, verifyPassword } from "../services/cfopAccountAuth";
import { passwordResetEmailConfigured, sendCfopPasswordResetEmail } from "../services/cfopPasswordResetMail";
import { listCfopAccountSessions, revokeCfopAccountSessionById, revokeOtherCfopAccountSessions, createCfopAccount, createCfopPasswordResetToken, consumeCfopPasswordResetToken, findCfopAccountByEmail, findCfopAccountPublicById, getCfopAccountCloudState, getCfopAccountBackground, saveCfopAccountAvatar, deleteCfopAccountAvatar, getCfopAccountBackgroundUpdatedAt, saveCfopAccountBackground, deleteCfopAccountBackground, markCfopAccountSignedIn, saveCfopAccountCloudState, updateCfopAccountPassword, updateCfopAccountProfile, deleteCfopAccount, findCfopIdentity, linkCfopIdentity, unlinkCfopIdentity, listCfopIdentities, type OAuthProvider } from "../db";
import type { GoogleIdentity } from "../services/googleAuth";
import type { FacebookIdentity } from "../services/facebookAuth";
import { cfopAccountProcedure, publicProcedure, rateLimitMiddleware, router } from "../_core/trpc";
import { accountWcaRouter } from "./wca";
import { AVATAR_IMAGE_INVALID_MESSAGE, AVATAR_IMAGE_MAX_DATA_URL_LENGTH, AVATAR_IMAGE_TOO_LARGE_MESSAGE, checkAvatarImage } from "../services/avatarImage";
import { BACKGROUND_IMAGE_INVALID_MESSAGE, BACKGROUND_IMAGE_MAX_DATA_URL_LENGTH, BACKGROUND_IMAGE_TOO_LARGE_MESSAGE, checkBackgroundImage } from "../services/backgroundImage";
import { syncPersonalBests } from "../services/personalBests";
import { isCommunityAdminAccount, isCommunityAdminEmail } from "../services/communityAdmin";
import { assertFeatureEnabled } from "../services/siteFeatures";
import { CLOUD_STATE_MAX_BYTES } from "../../shared/solveHistoryLimits";
import { cloudStateInput, credentialsInput, passwordInput, profileInput } from "./inputs";

function emailSubject(input: unknown) {
  const email = (input as { email?: unknown } | null)?.email;
  if (typeof email !== "string" || !email.trim()) return "";
  return normalizeEmail(email);
}

function validateCloudPayload(payload: unknown) {
  const size = Buffer.byteLength(JSON.stringify(payload), "utf8");
  if (size > CLOUD_STATE_MAX_BYTES) throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "Dữ liệu đồng bộ quá lớn. Hãy xuất backup cục bộ trước." });
  return payload;
}

/** Phần mà bản web cũ (còn mở ở tab hay máy khác) không biết nên không gửi lên; giữ lại bản đang lưu. */
const CARRIED_CLOUD_KEYS = ["cfop", "bldStudy", "appearance", "wardrobe", "cubes"] as const;

async function keepUnsentProgress(accountId: number, payload: Record<string, unknown>) {
  if (CARRIED_CLOUD_KEYS.every(key => payload[key] !== undefined)) return payload;
  const stored = (await getCfopAccountCloudState(accountId))?.payload as Record<string, unknown> | undefined;
  for (const key of CARRIED_CLOUD_KEYS) {
    if (payload[key] === undefined && stored?.[key] !== undefined) payload = { ...payload, [key]: stored[key] };
  }
  return payload;
}

function normalizeCloudPayload(input: { schemaVersion?: 1 | 2; version?: 1 | 2; baseVersion?: number | null; accountId?: number } & Record<string, unknown>) {
  const { schemaVersion, version, baseVersion: _baseVersion, accountId: _accountId, ...rest } = input;
  return { ...rest, schema: "cfop-account-cloud-state", schemaVersion: schemaVersion ?? version };
}

export async function resolveOAuthAccount(provider: OAuthProvider, identity: GoogleIdentity | FacebookIdentity) {
  const linked = await findCfopIdentity(provider, identity.subject);
  if (linked) return linked.accountId;
  let account = await findCfopAccountByEmail(identity.email);
  if (account) {
    // Đăng ký bằng mật khẩu không xác minh email, nên chỉ tự nhập khi email này đã được Google/Facebook xác nhận cho tài khoản.
    const proven = (await listCfopIdentities(account.id)).some(row => normalizeEmail(row.email) === identity.email);
    if (!proven) throw new TRPCError({ code: "CONFLICT", message: "Email này đã có tài khoản. Hãy đăng nhập bằng mật khẩu (hoặc đặt lại mật khẩu) rồi liên kết trong Cài đặt, mục Đăng nhập & thiết bị." });
  } else {
    await assertFeatureEnabled("signup");
    account = await createCfopAccount({
      email: identity.email,
      displayName: identity.name.slice(0, 80),
      passwordHash: await hashPassword(randomBytes(32).toString("base64url")),
    });
  }
  await linkCfopIdentity(account.id, provider, identity.subject, identity.email);
  return account.id;
}

export const accountRouter = router({
  // ctx.cfopAccount đã có đủ các trường công khai (đọc cùng lúc với phiên). Riêng quyền quản trị
  // phải xét cả email Google/Facebook đã liên kết, nên tính lại ở đây.
  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.cfopAccount) return null;
    return { ...ctx.cfopAccount, isAdmin: await isCommunityAdminAccount(ctx.cfopAccount) };
  }),
  googleConfigured: publicProcedure.query(() => Boolean(configuredGoogleClientId())),
  googleLogin: publicProcedure
    .input(z.object({ idToken: z.string().min(1).max(4096) }))
    .use(rateLimitMiddleware("login", () => ""))
    .mutation(async ({ ctx, input }) => {
      const identity = await verifyGoogleIdToken(input.idToken);
      if (!identity) throw new TRPCError({ code: "UNAUTHORIZED", message: "Không thể xác thực tài khoản Google." });
      const accountId = await resolveOAuthAccount("google", { ...identity, email: normalizeEmail(identity.email) });
      await markCfopAccountSignedIn(accountId);
      await createCfopAccountBrowserSession(ctx.req, ctx.res, accountId);
      return findCfopAccountPublicById(accountId);
    }),
  facebookConfigured: publicProcedure.query(() => {
    const { appId, appSecret } = configuredFacebookApp();
    return Boolean(appId && appSecret);
  }),
  facebookLogin: publicProcedure
    .input(z.object({ accessToken: z.string().min(1).max(2048) }))
    .use(rateLimitMiddleware("login", () => ""))
    .mutation(async ({ ctx, input }) => {
      const identity = await verifyFacebookAccessToken(input.accessToken);
      if (!identity) throw new TRPCError({ code: "UNAUTHORIZED", message: "Không thể xác thực tài khoản Facebook." });
      const accountId = await resolveOAuthAccount("facebook", { ...identity, email: normalizeEmail(identity.email) });
      await markCfopAccountSignedIn(accountId);
      await createCfopAccountBrowserSession(ctx.req, ctx.res, accountId);
      return findCfopAccountPublicById(accountId);
    }),
  register: publicProcedure.input(credentialsInput.extend({ displayName: z.string().trim().min(2, "Tên hiển thị cần ít nhất 2 ký tự.").max(80) })).use(rateLimitMiddleware("register", (input) => emailSubject(input))).mutation(async ({ ctx, input }) => {
    const email = normalizeEmail(input.email);
    // Đăng ký bằng mật khẩu không xác minh email, nên email quản trị chưa có tài khoản chỉ mở được qua
    // Google, Facebook hay WCA; nếu không ai gõ đúng email đó cũng thành quản trị viên.
    if (isCommunityAdminEmail(email) || (await findCfopAccountByEmail(email))) throw new TRPCError({ code: "CONFLICT", message: "Email này đã có tài khoản Cubivance." });
    const account = await createCfopAccount({ email, displayName: input.displayName, passwordHash: await hashPassword(input.password) });
    await createCfopAccountBrowserSession(ctx.req, ctx.res, account.id);
    return findCfopAccountPublicById(account.id);
  }),
  login: publicProcedure.input(credentialsInput).use(rateLimitMiddleware("login", (input) => emailSubject(input))).mutation(async ({ ctx, input }) => {
    const account = await findCfopAccountByEmail(normalizeEmail(input.email));
    if (!account || !(await verifyPassword(input.password, account.passwordHash))) throw new TRPCError({ code: "UNAUTHORIZED", message: "Email hoặc mật khẩu không đúng." });
    await markCfopAccountSignedIn(account.id);
    await createCfopAccountBrowserSession(ctx.req, ctx.res, account.id);
    return findCfopAccountPublicById(account.id);
  }),
  logout: publicProcedure.mutation(async ({ ctx }) => { await clearCfopAccountBrowserSession(ctx.req, ctx.res); return { success: true } as const; }),
  profile: cfopAccountProcedure.query(({ ctx }) => ctx.cfopAccount),
  identities: cfopAccountProcedure.query(async ({ ctx }) => listCfopIdentities(ctx.cfopAccount.id)),
  linkIdentity: cfopAccountProcedure
    .input(z.object({ provider: z.enum(["google", "facebook"]), token: z.string().min(1).max(4096) }))
    .use(rateLimitMiddleware("login", () => ""))
    .mutation(async ({ ctx, input }) => {
      const identity = input.provider === "google"
        ? await verifyGoogleIdToken(input.token)
        : await verifyFacebookAccessToken(input.token);
      if (!identity) throw new TRPCError({ code: "UNAUTHORIZED", message: "Không thể xác thực tài khoản liên kết." });
      const existing = await findCfopIdentity(input.provider, identity.subject);
      if (existing && existing.accountId !== ctx.cfopAccount.id)
        throw new TRPCError({ code: "CONFLICT", message: "Liên kết này đã thuộc tài khoản khác." });
      if (!existing) await linkCfopIdentity(ctx.cfopAccount.id, input.provider, identity.subject, normalizeEmail(identity.email));
      return listCfopIdentities(ctx.cfopAccount.id);
    }),
  unlinkIdentity: cfopAccountProcedure
    .input(z.object({ provider: z.enum(["google", "facebook"]) }))
    .mutation(async ({ ctx, input }) => {
      const rows = await listCfopIdentities(ctx.cfopAccount.id);
      if (!rows.some(row => row.provider === input.provider))
        throw new TRPCError({ code: "NOT_FOUND", message: "Không tìm thấy liên kết này." });
      if (rows.length <= 1)
        throw new TRPCError({ code: "BAD_REQUEST", message: "Không thể gỡ liên kết cuối cùng." });
      await unlinkCfopIdentity(ctx.cfopAccount.id, input.provider);
      return listCfopIdentities(ctx.cfopAccount.id);
    }),
  updateProfile: cfopAccountProcedure.input(profileInput).mutation(async ({ ctx, input }) => { await updateCfopAccountProfile(ctx.cfopAccount.id, input); return findCfopAccountPublicById(ctx.cfopAccount.id); }),
  deleteAccount: cfopAccountProcedure
    .input(z.object({ confirmEmail: z.string().trim().max(320) }))
    .use(rateLimitMiddleware("login", () => ""))
    .mutation(async ({ ctx, input }) => {
      if (normalizeEmail(input.confirmEmail) !== normalizeEmail(ctx.cfopAccount.email)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Email xác nhận không khớp." });
      }
      await deleteCfopAccount(ctx.cfopAccount.id);
      await clearCfopAccountBrowserSession(ctx.req, ctx.res);
      return { success: true } as const;
    }),
  cloudState: router({
    get: cfopAccountProcedure.query(async ({ ctx }) => { const state = await getCfopAccountCloudState(ctx.cfopAccount.id); return state ? { payload: state.payload, updatedAt: state.updatedAt, revision: state.version } : null; }),
    save: cfopAccountProcedure.input(cloudStateInput).mutation(async ({ ctx, input }) => {
      if (input.baseVersion === undefined) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Ứng dụng đã được cập nhật. Hãy tải lại trang để đồng bộ dữ liệu.",
        });
      }
      // Tab cũ còn giữ dữ liệu của tài khoản trước, trong khi trình duyệt đã đăng nhập tài khoản khác.
      if (input.accountId !== undefined && input.accountId !== ctx.cfopAccount.id) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Ứng dụng đã được cập nhật. Hãy tải lại trang để đồng bộ dữ liệu." });
      }
      try {
        const payload = validateCloudPayload(await keepUnsentProgress(ctx.cfopAccount.id, normalizeCloudPayload(input)));
        const state = await saveCfopAccountCloudState(ctx.cfopAccount.id, payload, input.baseVersion);
        if (state) {
          // Bảng xếp hạng bạn bè đọc kỷ lục đã tính sẵn; lỗi ở đây không được làm hỏng việc đồng bộ.
          void syncPersonalBests(ctx.cfopAccount.id, payload, state.version).catch(error => console.warn("[personalBests] sync failed", error));
        }
        return { updatedAt: state?.updatedAt ?? new Date(), revision: state?.version ?? 0 };
      } catch (error) {
        if ((error as { code?: string }).code === "CONFLICT") {
          throw new TRPCError({ code: "CONFLICT", message: "Trạng thái đám mây đã được cập nhật ở thiết bị khác. Hãy tải lại và đồng bộ lại." });
        }
        throw error;
      }
    }),
  }),
  avatar: router({
    save: cfopAccountProcedure
      .input(z.object({ image: z.string().min(1).max(AVATAR_IMAGE_MAX_DATA_URL_LENGTH, AVATAR_IMAGE_TOO_LARGE_MESSAGE) }))
      .use(rateLimitMiddleware("avatarUpload", () => ""))
      .mutation(async ({ ctx, input }) => {
        const check = checkAvatarImage(input.image);
        if (!check.ok) {
          throw new TRPCError({
            code: check.reason === "tooLarge" ? "PAYLOAD_TOO_LARGE" : "BAD_REQUEST",
            message: check.reason === "tooLarge" ? AVATAR_IMAGE_TOO_LARGE_MESSAGE : AVATAR_IMAGE_INVALID_MESSAGE,
          });
        }
        const updatedAt = await saveCfopAccountAvatar(ctx.cfopAccount.id, input.image);
        return { avatarUrl: `/api/avatar/${ctx.cfopAccount.id}?v=${updatedAt}` };
      }),
    remove: cfopAccountProcedure.mutation(async ({ ctx }) => {
      await deleteCfopAccountAvatar(ctx.cfopAccount.id);
      return { success: true } as const;
    }),
  }),
  background: router({
    // knownUpdatedAt là mốc client đang giữ: trùng thì chỉ trả mốc, không gửi lại cả ảnh.
    get: cfopAccountProcedure
      .input(z.object({ knownUpdatedAt: z.number().int().nonnegative().nullable() }))
      .query(async ({ ctx, input }) => {
        const updatedAt = await getCfopAccountBackgroundUpdatedAt(ctx.cfopAccount.id);
        if (updatedAt === null) return { updatedAt: null, image: null };
        if (updatedAt === input.knownUpdatedAt) return { updatedAt, image: null };
        const row = await getCfopAccountBackground(ctx.cfopAccount.id);
        return row ? { updatedAt: row.updatedAt, image: row.image } : { updatedAt: null, image: null };
      }),
    save: cfopAccountProcedure
      .input(z.object({ image: z.string().min(1).max(BACKGROUND_IMAGE_MAX_DATA_URL_LENGTH, BACKGROUND_IMAGE_TOO_LARGE_MESSAGE) }))
      .use(rateLimitMiddleware("backgroundUpload", () => ""))
      .mutation(async ({ ctx, input }) => {
        const check = checkBackgroundImage(input.image);
        if (!check.ok) {
          throw new TRPCError({
            code: check.reason === "tooLarge" ? "PAYLOAD_TOO_LARGE" : "BAD_REQUEST",
            message: check.reason === "tooLarge" ? BACKGROUND_IMAGE_TOO_LARGE_MESSAGE : BACKGROUND_IMAGE_INVALID_MESSAGE,
          });
        }
        return { updatedAt: await saveCfopAccountBackground(ctx.cfopAccount.id, input.image) };
      }),
    remove: cfopAccountProcedure.mutation(async ({ ctx }) => {
      await deleteCfopAccountBackground(ctx.cfopAccount.id);
      return { updatedAt: null };
    }),
  }),
  changePassword: cfopAccountProcedure.input(z.object({ currentPassword: passwordInput, newPassword: passwordInput })).use(rateLimitMiddleware("login", () => "")).mutation(async ({ ctx, input }) => {
    const account = await findCfopAccountByEmail(ctx.cfopAccount.email);
    if (!account || !(await verifyPassword(input.currentPassword, account.passwordHash))) throw new TRPCError({ code: "UNAUTHORIZED", message: "Mật khẩu hiện tại không đúng." });
    await updateCfopAccountPassword(account.id, await hashPassword(input.newPassword), currentSessionTokenHash(ctx.req));
    return { success: true } as const;
  }),
  requestPasswordReset: publicProcedure.input(z.object({ email: z.string().trim().email("Email không hợp lệ.").max(320) })).use(rateLimitMiddleware("requestPasswordReset", (input) => emailSubject(input))).mutation(async ({ input }) => {
    const account = await findCfopAccountByEmail(normalizeEmail(input.email));
    if (account && passwordResetEmailConfigured()) {
      const rawToken = randomBytes(32).toString("base64url");
      await createCfopPasswordResetToken(account.id, hashSessionToken(rawToken), new Date(Date.now() + 30 * 60 * 1000));
      try { await sendCfopPasswordResetEmail({ email: account.email, displayName: account.displayName, resetToken: rawToken }); } catch (error) { console.error("[CFOP] Password reset email failed", error); }
    }
    return { success: true, emailConfigured: passwordResetEmailConfigured() } as const;
  }),
  resetPassword: publicProcedure.input(z.object({ token: z.string().min(32).max(160), newPassword: passwordInput })).use(rateLimitMiddleware("resetPassword", () => "")).mutation(async ({ ctx, input }) => {
    const account = await consumeCfopPasswordResetToken(hashSessionToken(input.token), await hashPassword(input.newPassword));
    if (!account) throw new TRPCError({ code: "BAD_REQUEST", message: "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn." });
    await createCfopAccountBrowserSession(ctx.req, ctx.res, account.id);
    return findCfopAccountPublicById(account.id);
  }),
  sessions: router({
    list: cfopAccountProcedure.query(async ({ ctx }) => {
      const currentHash = currentSessionTokenHash(ctx.req);
      const rows = await listCfopAccountSessions(ctx.cfopAccount.id);
      const sessions = rows.map(({ tokenHash, ...row }) => ({ ...row, current: tokenHash === currentHash }));
      return { sessions, currentDeviceType: sessions.find(row => row.current)?.deviceType ?? null };
    }),
    revoke: cfopAccountProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      await revokeCfopAccountSessionById(ctx.cfopAccount.id, input.id);
      return { success: true } as const;
    }),
    revokeOthers: cfopAccountProcedure.mutation(async ({ ctx }) => {
      const currentHash = currentSessionTokenHash(ctx.req);
      if (currentHash) await revokeOtherCfopAccountSessions(ctx.cfopAccount.id, currentHash);
      return { success: true } as const;
    }),
  }),
  wca: accountWcaRouter,
});
