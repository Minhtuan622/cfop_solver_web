import { sql } from "drizzle-orm";
import { bigint, boolean, foreignKey, index, int, json, mediumtext, mysqlEnum, mysqlTable, primaryKey, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

export const cfopAccounts = mysqlTable("cfop_accounts", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  displayName: varchar("displayName", { length: 80 }).notNull(),
  bio: varchar("bio", { length: 280 }).default("").notNull(),
  avatarUrl: varchar("avatarUrl", { length: 512 }).default("").notNull(),
  // Mốc (ms) của ảnh đại diện tự tải lên; null = đang dùng ảnh WCA. Ảnh nằm ở cfop_account_avatars.
  customAvatarAt: bigint("customAvatarAt", { mode: "number" }),
  goalMs: int("goalMs"),
  wcaId: varchar("wcaId", { length: 10 }).unique(),
  // Mốc WCA xác nhận (đăng nhập hoặc liên kết WCA) rằng tài khoản là chủ của wcaId; null thì không đăng nhập bằng WCA ID này được.
  wcaVerifiedAt: timestamp("wcaVerifiedAt"),
  // Cộng đồng: tỉnh/thành (gợi ý kết bạn cùng tỉnh) và quyền riêng tư. "" = chưa chọn tỉnh.
  province: varchar("province", { length: 64 }).default("").notNull(),
  // Tài khoản riêng tư: người lạ chỉ thấy tên và ảnh, theo dõi phải chờ duyệt.
  isPrivate: boolean("isPrivate").default(false).notNull(),
  // Ai được nhắn tin: "everyone" | "friends" | "nobody".
  messagePolicy: varchar("messagePolicy", { length: 16 }).default("friends").notNull(),
  // Ai xem được hoạt động trên bảng tin: "everyone" | "friends" | "nobody".
  activityVisibility: varchar("activityVisibility", { length: 16 }).default("everyone").notNull(),
  // Tự đăng thành tích (PB, giải xong, chuỗi ngày) lên bảng tin.
  autoPostAchievements: boolean("autoPostAchievements").default(true).notNull(),
  // Bài ghim lên đầu trang cá nhân; đọc lại mỗi lần và bỏ qua nếu bài đã xoá hay bị ẩn.
  pinnedPostId: int("pinnedPostId"),
  // Quản trị viên khoá tài khoản (vi phạm): không đăng nhập được, bài và bình luận không hiện với ai.
  lockedAt: timestamp("lockedAt"),
  lockReason: varchar("lockReason", { length: 200 }).default("").notNull(),
  passwordHash: varchar("passwordHash", { length: 255 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
}, (table) => [
  // Tìm người theo đầu tên dùng được index thay vì quét cả bảng. Chữ giữa tên đi theo index FULLTEXT ngram
  // cfop_accounts_display_name_ft, tạo tay trong migration 0046 vì drizzle chưa khai báo được loại index này.
  index("cfop_accounts_display_name_idx").on(table.displayName),
]);

export const cfopAccountIdentities = mysqlTable("cfop_account_identities", {
  id: int("id").autoincrement().primaryKey(),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  provider: varchar("provider", { length: 16 }).notNull(),
  providerSubject: varchar("providerSubject", { length: 191 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("cfop_account_identities_provider_subject_unique").on(table.provider, table.providerSubject),
  index("cfop_account_identities_account_idx").on(table.accountId),
]);

export const cfopAccountSessions = mysqlTable("cfop_account_sessions", {
  id: int("id").autoincrement().primaryKey(),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  tokenHash: varchar("tokenHash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  lastSeenAt: timestamp("lastSeenAt").defaultNow().notNull(),
  deviceType: varchar("deviceType", { length: 16 }).notNull().default("desktop"),
  clientKind: varchar("clientKind", { length: 8 }).notNull().default("web"),
  os: varchar("os", { length: 32 }).notNull().default(""),
  browser: varchar("browser", { length: 32 }).notNull().default(""),
  ipMasked: varchar("ipMasked", { length: 48 }).notNull().default(""),
}, (table) => [index("cfop_account_sessions_account_idx").on(table.accountId), index("cfop_account_sessions_expires_idx").on(table.expiresAt)]);

export const cfopAccountCloudStates = mysqlTable("cfop_account_cloud_states", {
  accountId: int("accountId").primaryKey().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  payload: json("payload").notNull(),
  version: int("version").notNull().default(1),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

// Ảnh nền người dùng tự tải lên, đi theo tài khoản. Ảnh đã được trình duyệt thu nhỏ và
// mã hoá thành data URL (webp/jpeg/png, tối đa ~2 MB) trước khi gửi; xem
// server/services/backgroundImage.ts. updatedAt tính bằng mili giây để client so khớp.
export const cfopAccountBackgrounds = mysqlTable("cfop_account_backgrounds", {
  accountId: int("accountId").primaryKey().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  image: mediumtext("image").notNull(),
  updatedAt: bigint("updatedAt", { mode: "number" }).notNull(),
});

// Ảnh đại diện người dùng tự tải lên: trình duyệt cắt vuông, thu về 384px rồi mã hoá thành
// data URL (webp/jpeg/png, tối đa ~256 KB); xem server/services/avatarImage.ts. Phục vụ qua
// GET /api/avatar/:accountId để mọi nơi hiện avatar chỉ cần một URL ngắn.
export const cfopAccountAvatars = mysqlTable("cfop_account_avatars", {
  accountId: int("accountId").primaryKey().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  image: mediumtext("image").notNull(),
  updatedAt: bigint("updatedAt", { mode: "number" }).notNull(),
});

export const cfopPasswordResetTokens = mysqlTable("cfop_password_reset_tokens", {
  id: int("id").autoincrement().primaryKey(),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  tokenHash: varchar("tokenHash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("cfop_password_reset_account_idx").on(table.accountId), index("cfop_password_reset_expires_idx").on(table.expiresAt)]);

export const cfopWcaOauthStates = mysqlTable("cfop_wca_oauth_states", {
  id: int("id").autoincrement().primaryKey(),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  stateHash: varchar("stateHash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("cfop_wca_oauth_account_idx").on(table.accountId), index("cfop_wca_oauth_expires_idx").on(table.expiresAt)]);

export const cfopCompetitionRooms = mysqlTable("cfop_competition_rooms", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 10 }).notNull(),
  name: varchar("name", { length: 80 }).notNull(),
  hostAccountId: int("hostAccountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  status: mysqlEnum("status", ["waiting", "active", "finished"]).notNull().default("waiting"),
  format: mysqlEnum("format", ["best_of_3", "ao5", "ao12", "free"]).notNull().default("ao5"),
  eventId: varchar("eventId", { length: 10 }).notNull().default("333"),
  multiBlindCubes: int("multiBlindCubes").notNull().default(2),
  maxPlayers: int("maxPlayers").notNull().default(8),
  currentRound: int("currentRound").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [uniqueIndex("cfop_competition_rooms_code_unique").on(table.code), index("cfop_competition_rooms_host_idx").on(table.hostAccountId)]);

export const cfopCompetitionMembers = mysqlTable("cfop_competition_members", {
  id: int("id").autoincrement().primaryKey(),
  roomId: int("roomId").notNull().references(() => cfopCompetitionRooms.id, { onDelete: "cascade" }),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  role: mysqlEnum("role", ["player", "spectator", "moderator"]).notNull().default("player"),
  joinedAt: timestamp("joinedAt").defaultNow().notNull(),
  lastSeen: timestamp("lastSeen").defaultNow().notNull(),
  removedAt: timestamp("removedAt"),
}, (table) => [uniqueIndex("cfop_competition_members_room_account_unique").on(table.roomId, table.accountId), index("cfop_competition_members_account_idx").on(table.accountId)]);

export const cfopCompetitionModerationLogs = mysqlTable("cfop_competition_moderation_logs", {
  id: int("id").autoincrement().primaryKey(),
  roomId: int("roomId").notNull().references(() => cfopCompetitionRooms.id, { onDelete: "cascade" }),
  actorAccountId: int("actorAccountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  targetAccountId: int("targetAccountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  action: mysqlEnum("action", ["remove_spectator"]).notNull().default("remove_spectator"),
  reason: varchar("reason", { length: 280 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("cfop_competition_moderation_room_created_idx").on(table.roomId, table.createdAt), index("cfop_competition_moderation_target_idx").on(table.targetAccountId)]);

export const cfopCompetitionRounds = mysqlTable("cfop_competition_rounds", {
  id: int("id").autoincrement().primaryKey(),
  roomId: int("roomId").notNull().references(() => cfopCompetitionRooms.id, { onDelete: "cascade" }),
  sequence: int("sequence").notNull(),
  scramble: varchar("scramble", { length: 255 }).notNull(),
  scrambleBundle: json("scrambleBundle"),
  status: mysqlEnum("status", ["active", "finished"]).notNull().default("active"),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
}, (table) => [uniqueIndex("cfop_competition_rounds_room_sequence_unique").on(table.roomId, table.sequence), index("cfop_competition_rounds_room_idx").on(table.roomId)]);

export const cfopCompetitionResults = mysqlTable("cfop_competition_results", {
  id: int("id").autoincrement().primaryKey(),
  roundId: int("roundId").notNull().references(() => cfopCompetitionRounds.id, { onDelete: "cascade" }),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  elapsedMs: int("elapsedMs").notNull(),
  inspectionMs: int("inspectionMs").notNull().default(0),
  penalty: mysqlEnum("penalty", ["none", "+2", "DNF"]).notNull().default("none"),
  multiBlindAttempted: int("multiBlindAttempted"),
  multiBlindSolved: int("multiBlindSolved"),
  multiBlindScore: int("multiBlindScore"),
  flags: varchar("flags", { length: 80 }).notNull().default(""),
  submittedAt: timestamp("submittedAt").defaultNow().notNull(),
}, (table) => [uniqueIndex("cfop_competition_results_round_account_unique").on(table.roundId, table.accountId), index("cfop_competition_results_account_idx").on(table.accountId)]);

export const cfopCompetitionMessages = mysqlTable("cfop_competition_messages", {
  id: int("id").autoincrement().primaryKey(),
  roomId: int("roomId").notNull().references(() => cfopCompetitionRooms.id, { onDelete: "cascade" }),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  content: varchar("content", { length: 500 }).notNull(),
  /** Quản trị viên ẩn, hoặc đủ người báo cáo: không còn hiện trong phòng. */
  hiddenAt: timestamp("hiddenAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("cfop_competition_messages_room_created_idx").on(table.roomId, table.createdAt), index("cfop_competition_messages_account_idx").on(table.accountId)]);

export const cfopPushSubscriptions = mysqlTable("cfop_push_subscriptions", {
  id: int("id").autoincrement().primaryKey(),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  endpoint: varchar("endpoint", { length: 512 }).notNull(),
  p256dh: varchar("p256dh", { length: 160 }).notNull(),
  auth: varchar("auth", { length: 64 }).notNull(),
  tzOffsetMinutes: int("tzOffsetMinutes").default(0).notNull(),
  nextDueAt: bigint("nextDueAt", { mode: "number" }),
  dueCount: int("dueCount").default(0).notNull(),
  lastNotifiedAt: bigint("lastNotifiedAt", { mode: "number" }),
  dailyReminder: boolean("dailyReminder").default(false).notNull(),
  lastDailyKey: varchar("lastDailyKey", { length: 10 }),
  locale: varchar("locale", { length: 5 }).default("vi").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [uniqueIndex("cfop_push_subscriptions_endpoint_idx").on(table.endpoint), index("cfop_push_subscriptions_account_idx").on(table.accountId), index("cfop_push_subscriptions_due_idx").on(table.nextDueAt)]);

export const cfopDailyResults = mysqlTable("cfop_daily_results", {
  id: int("id").autoincrement().primaryKey(),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  dateKey: varchar("dateKey", { length: 10 }).notNull(),
  eventId: varchar("eventId", { length: 16 }).notNull(),
  elapsedMs: int("elapsedMs").notNull(),
  penalty: mysqlEnum("penalty", ["none", "+2", "DNF"]).notNull().default("none"),
  flags: varchar("flags", { length: 80 }).notNull().default(""),
  submittedAt: timestamp("submittedAt").defaultNow().notNull(),
  // Thời gian dùng để xếp hạng: +2 cộng 2 giây, DNF là số lớn nhất để luôn xếp cuối.
  effectiveMs: int("effectiveMs").generatedAlwaysAs(sql`(case when \`penalty\` = 'DNF' then 2147483647 when \`penalty\` = '+2' then \`elapsedMs\` + 2000 else \`elapsedMs\` end)`, { mode: "stored" }),
}, (table) => [uniqueIndex("cfop_daily_results_account_day_event_unique").on(table.accountId, table.dateKey, table.eventId), index("cfop_daily_results_rank_idx").on(table.dateKey, table.eventId, table.effectiveMs, table.accountId)]);

/** Thành tích tốt nhất của mỗi tài khoản trong một tuần (thứ Hai đầu tuần), cập nhật mỗi lần nộp kết quả hằng ngày. */
export const cfopDailyWeekBests = mysqlTable("cfop_daily_week_bests", {
  id: int("id").autoincrement().primaryKey(),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  weekStart: varchar("weekStart", { length: 10 }).notNull(),
  eventId: varchar("eventId", { length: 16 }).notNull(),
  bestMs: int("bestMs").notNull(),
  days: int("days").notNull().default(1),
}, (table) => [uniqueIndex("cfop_daily_week_bests_account_week_event_unique").on(table.accountId, table.weekStart, table.eventId), index("cfop_daily_week_bests_rank_idx").on(table.weekStart, table.eventId, table.bestMs, table.accountId)]);

/**
 * Kết quả thử thách 3x3 OH hằng tuần: mỗi tài khoản một lượt nộp 5 lần giải cho mỗi tuần. Nhóm nào cũng xếp hạng
 * từ bảng này theo thành viên của nhóm, nên nộp một lần là hiện ở mọi nhóm mình đang ở.
 */
export const cfopOhWeeklyResults = mysqlTable("cfop_oh_weekly_results", {
  id: int("id").autoincrement().primaryKey(),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  weekStart: varchar("weekStart", { length: 10 }).notNull(),
  attempts: json("attempts").notNull(),
  /** Ao5; DNF lưu số lớn nhất để xếp cuối. */
  averageMs: int("averageMs").notNull(),
  bestMs: int("bestMs").notNull(),
  submittedAt: timestamp("submittedAt").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("cfop_oh_weekly_results_week_account_unique").on(table.weekStart, table.accountId),
  index("cfop_oh_weekly_results_rank_idx").on(table.weekStart, table.averageMs, table.bestMs, table.accountId),
]);

export const cfopDailyScrambles = mysqlTable("cfop_daily_scrambles", {
  id: int("id").autoincrement().primaryKey(),
  dateKey: varchar("dateKey", { length: 10 }).notNull(),
  eventId: varchar("eventId", { length: 16 }).notNull(),
  scramble: text("scramble").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [uniqueIndex("cfop_daily_scrambles_day_event_unique").on(table.dateKey, table.eventId)]);

export const cfopAlgorithmSubmissions = mysqlTable("cfop_algorithm_submissions", {
  id: int("id").autoincrement().primaryKey(),
  caseId: varchar("caseId", { length: 64 }).notNull(),
  algorithm: varchar("algorithm", { length: 600 }).notNull(),
  /** SHA-256 của chuỗi nước đã chuẩn hoá: hai cách viết cùng công thức chỉ có một dòng. */
  algorithmKey: varchar("algorithmKey", { length: 64 }).notNull(),
  /** Người gửi. Thành null khi họ xoá tài khoản: công thức vẫn ở lại cho người khác đang dùng. */
  accountId: int("accountId").references(() => cfopAccounts.id, { onDelete: "set null" }),
  status: mysqlEnum("status", ["approved", "hidden"]).notNull().default("approved"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [uniqueIndex("cfop_algorithm_submissions_case_key_unique").on(table.caseId, table.algorithmKey), index("cfop_algorithm_submissions_account_idx").on(table.accountId, table.createdAt)]);

export const cfopAlgorithmAdoptions = mysqlTable("cfop_algorithm_adoptions", {
  id: int("id").autoincrement().primaryKey(),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  caseId: varchar("caseId", { length: 64 }).notNull(),
  submissionId: int("submissionId").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [uniqueIndex("cfop_algorithm_adoptions_account_case_unique").on(table.accountId, table.caseId), index("cfop_algorithm_adoptions_submission_idx").on(table.submissionId), foreignKey({ name: "cfop_algo_adoptions_submission_fk", columns: [table.submissionId], foreignColumns: [cfopAlgorithmSubmissions.id] }).onDelete("cascade")]);

export type CfopAccount = typeof cfopAccounts.$inferSelect;
export type InsertCfopAccount = typeof cfopAccounts.$inferInsert;
export type CfopAccountCloudState = typeof cfopAccountCloudStates.$inferSelect;
export type CfopAccountBackground = typeof cfopAccountBackgrounds.$inferSelect;
export type CfopWcaOauthState = typeof cfopWcaOauthStates.$inferSelect;
export type CfopCompetitionRoom = typeof cfopCompetitionRooms.$inferSelect;
export const cfopAlertEvents = mysqlTable("cfop_alert_events", {
  id: int("id").autoincrement().primaryKey(),
  dedupeKey: varchar("dedupeKey", { length: 160 }).notNull(),
  kind: varchar("kind", { length: 16 }).notNull(),
  payload: text("payload").notNull(),
  silent: boolean("silent").default(false).notNull(),
  createdAt: bigint("createdAt", { mode: "number" }).notNull(),
}, (table) => [uniqueIndex("cfop_alert_events_dedupe_idx").on(table.dedupeKey), index("cfop_alert_events_created_idx").on(table.createdAt)]);

export const cfopAlertSubscriptions = mysqlTable("cfop_alert_subscriptions", {
  id: int("id").autoincrement().primaryKey(),
  endpoint: varchar("endpoint", { length: 512 }).notNull(),
  p256dh: varchar("p256dh", { length: 160 }).notNull(),
  auth: varchar("auth", { length: 64 }).notNull(),
  tzOffsetMinutes: int("tzOffsetMinutes").default(0).notNull(),
  locale: varchar("locale", { length: 5 }).default("vi").notNull(),
  prefs: text("prefs").notNull(),
  lastEventId: int("lastEventId").default(0).notNull(),
  // Tài khoản đang đăng nhập trên thiết bị khi bật thông báo đẩy; nhận thêm thông báo cộng đồng. Đăng xuất thì về null.
  accountId: int("accountId").references(() => cfopAccounts.id, { onDelete: "set null" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [uniqueIndex("cfop_alert_subscriptions_endpoint_idx").on(table.endpoint), index("cfop_alert_subscriptions_account_idx").on(table.accountId)]);

export type CfopPushSubscription = typeof cfopPushSubscriptions.$inferSelect;

export type CfopAlertSubscription = typeof cfopAlertSubscriptions.$inferSelect;

export const cfopWcaExport = mysqlTable("cfop_wca_export", {
  key: varchar("key", { length: 80 }).primaryKey(),
  exportDate: varchar("exportDate", { length: 40 }).notNull(),
  payload: mediumtext("payload").notNull(),
  updatedAt: bigint("updatedAt", { mode: "number" }).notNull(),
});

/** Theo dõi một chiều. `pending` = đang chờ chủ tài khoản riêng tư duyệt. */
export const cfopSocialFollows = mysqlTable("cfop_social_follows", {
  followerId: int("followerId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  followeeId: int("followeeId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  pending: boolean("pending").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.followerId, table.followeeId], name: "cfop_social_follows_pk" }),
  index("cfop_social_follows_followee_idx").on(table.followeeId, table.pending),
]);

/** Lời mời kết bạn đang chờ; đồng ý thì chuyển thành hai dòng trong cfop_social_friendships, từ chối hay hủy thì xóa. */
export const cfopSocialFriendRequests = mysqlTable("cfop_social_friend_requests", {
  fromId: int("fromId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  toId: int("toId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.fromId, table.toId], name: "cfop_social_friend_requests_pk" }),
  index("cfop_social_friend_requests_to_idx").on(table.toId),
]);

/** Bạn bè hai chiều, lưu cả hai hướng (A→B và B→A) để đọc danh sách bạn của ai cũng chỉ cần một điều kiện. */
export const cfopSocialFriendships = mysqlTable("cfop_social_friendships", {
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  friendId: int("friendId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.accountId, table.friendId], name: "cfop_social_friendships_pk" }),
]);

export const cfopSocialBlocks = mysqlTable("cfop_social_blocks", {
  blockerId: int("blockerId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  blockedId: int("blockedId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.blockerId, table.blockedId], name: "cfop_social_blocks_pk" }),
  index("cfop_social_blocks_blocked_idx").on(table.blockedId),
]);

/**
 * Báo cáo người dùng, bình luận, nhóm, tin nhắn, công thức hay chat phòng thi. targetType: "account" | "post" | "comment" | "group" | "message" | "algorithm" | "roomMessage";
 * status: "open" | "dismissed" | "actioned". Người báo bị xóa tài khoản thì báo cáo vẫn giữ (reporterId = null).
 */
export const cfopSocialReports = mysqlTable("cfop_social_reports", {
  id: int("id").autoincrement().primaryKey(),
  reporterId: int("reporterId").references(() => cfopAccounts.id, { onDelete: "set null" }),
  targetType: varchar("targetType", { length: 16 }).notNull(),
  targetId: int("targetId").notNull(),
  reason: varchar("reason", { length: 24 }).notNull(),
  details: varchar("details", { length: 500 }).default("").notNull(),
  status: varchar("status", { length: 16 }).default("open").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  resolvedAt: timestamp("resolvedAt"),
  // Quản trị viên xử lý báo cáo và việc đã làm: "dismiss" | "hide" | "lock".
  resolvedBy: int("resolvedBy").references(() => cfopAccounts.id, { onDelete: "set null" }),
  resolution: varchar("resolution", { length: 16 }).default("").notNull(),
  // Nội dung đã tự ẩn vì nhiều người cùng báo cáo, đang chờ quản trị viên xem; bỏ qua báo cáo thì hiện lại.
  autoHidden: boolean("autoHidden").default(false).notNull(),
}, (table) => [
  index("cfop_social_reports_status_idx").on(table.status, table.createdAt),
  index("cfop_social_reports_target_idx").on(table.targetType, table.targetId),
]);

/**
 * Bài trên bảng tin: một thành tích (kind "pb" | "competition" | "streak") kèm lời nhắn, hoặc chỉ lời nhắn (kind "text").
 * details là JSON nhỏ tuỳ loại (pb: { record, eventId, valueMs }; competition: { roomName, rank, players, ... };
 * streak: { days }). dedupeKey chặn đăng trùng một thành tích. hiddenAt do quản trị viên ẩn.
 */
export const cfopFeedPosts = mysqlTable("cfop_feed_posts", {
  id: int("id").autoincrement().primaryKey(),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  kind: varchar("kind", { length: 16 }).notNull(),
  details: json("details"),
  text: varchar("text", { length: 500 }).default("").notNull(),
  dedupeKey: varchar("dedupeKey", { length: 80 }),
  // Bài đăng trong một nhóm; null là bài trên trang cá nhân. Bài trong nhóm chỉ hiện ở bảng tin của nhóm.
  groupId: int("groupId").references(() => cfopGroups.id, { onDelete: "cascade" }),
  hiddenAt: timestamp("hiddenAt"),
  // Lần cuối tác giả sửa lời nhắn hay ảnh; null là chưa sửa.
  editedAt: timestamp("editedAt"),
  // Số người thả từng cảm xúc, cộng trừ ngay khi thả hay bỏ để bảng tin không phải đếm lại cfop_feed_likes.
  likeCount: int("likeCount").default(0).notNull(),
  hahaCount: int("hahaCount").default(0).notNull(),
  wowCount: int("wowCount").default(0).notNull(),
  // Số bình luận chưa bị ẩn, đếm lại từ cfop_feed_comments mỗi khi có bình luận thêm, xoá hay bị ẩn.
  commentCount: int("commentCount").default(0).notNull(),
  // Người được nhắc tên bằng "@Tên" trong lời nhắn: [{ id, name }], null khi không nhắc ai.
  mentions: json("mentions"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  index("cfop_feed_posts_account_idx").on(table.accountId, table.id),
  index("cfop_feed_posts_group_idx").on(table.groupId, table.id),
  uniqueIndex("cfop_feed_posts_dedupe_unique").on(table.accountId, table.dedupeKey),
]);

/**
 * Ảnh đính kèm bài trên bảng tin (tối đa 4 ảnh một bài), lưu dạng data URL như ảnh đại diện.
 * token ngẫu nhiên nằm trong URL /api/feed-image/:token nên không đoán được ảnh của bài riêng tư.
 */
export const cfopFeedPostImages = mysqlTable("cfop_feed_post_images", {
  id: int("id").autoincrement().primaryKey(),
  postId: int("postId").notNull().references(() => cfopFeedPosts.id, { onDelete: "cascade" }),
  position: int("position").notNull(),
  token: varchar("token", { length: 32 }).notNull().unique(),
  image: mediumtext("image").notNull(),
  width: int("width").notNull(),
  height: int("height").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  index("cfop_feed_post_images_post_idx").on(table.postId, table.position),
]);

/** Cảm xúc thả cho bài: mỗi người một cảm xúc mỗi bài. reaction: "like" | "haha" | "wow". */
export const cfopFeedLikes = mysqlTable("cfop_feed_likes", {
  postId: int("postId").notNull().references(() => cfopFeedPosts.id, { onDelete: "cascade" }),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  reaction: varchar("reaction", { length: 8 }).default("like").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.postId, table.accountId], name: "cfop_feed_likes_pk" }),
  index("cfop_feed_likes_account_idx").on(table.accountId),
  // Danh sách người thả cảm xúc của một bài, mới nhất trước.
  index("cfop_feed_likes_post_created_idx").on(table.postId, table.createdAt),
]);

/** Bình chọn trong bài: 2 đến 4 lựa chọn, không sửa được sau khi đăng. */
export const cfopFeedPollOptions = mysqlTable("cfop_feed_poll_options", {
  id: int("id").autoincrement().primaryKey(),
  postId: int("postId").notNull().references(() => cfopFeedPosts.id, { onDelete: "cascade" }),
  position: int("position").notNull(),
  label: varchar("label", { length: 80 }).notNull(),
  // Cộng trừ khi có người chọn hay đổi lựa chọn, để không phải đếm lại phiếu mỗi lần tải bảng tin.
  voteCount: int("voteCount").default(0).notNull(),
}, (table) => [
  index("cfop_feed_poll_options_post_idx").on(table.postId, table.position),
]);

/** Phiếu bình chọn: mỗi người một phiếu mỗi bài, đổi được. */
export const cfopFeedPollVotes = mysqlTable("cfop_feed_poll_votes", {
  postId: int("postId").notNull().references(() => cfopFeedPosts.id, { onDelete: "cascade" }),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  optionId: int("optionId").notNull().references(() => cfopFeedPollOptions.id, { onDelete: "cascade" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.postId, table.accountId], name: "cfop_feed_poll_votes_pk" }),
  index("cfop_feed_poll_votes_account_idx").on(table.accountId),
]);

/** Bài mình lưu lại để xem sau. Chỉ mình thấy danh sách này. */
export const cfopFeedSaves = mysqlTable("cfop_feed_saves", {
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  postId: int("postId").notNull().references(() => cfopFeedPosts.id, { onDelete: "cascade" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.accountId, table.postId], name: "cfop_feed_saves_pk" }),
  index("cfop_feed_saves_post_idx").on(table.postId),
]);

/** Hashtag trong lời nhắn của bài, viết thường; ghi lại mỗi khi đăng hay sửa bài để trang hashtag đọc theo khoá chính. */
export const cfopFeedPostTags = mysqlTable("cfop_feed_post_tags", {
  tag: varchar("tag", { length: 40 }).notNull(),
  postId: int("postId").notNull().references(() => cfopFeedPosts.id, { onDelete: "cascade" }),
}, (table) => [
  primaryKey({ columns: [table.tag, table.postId], name: "cfop_feed_post_tags_pk" }),
  index("cfop_feed_post_tags_post_idx").on(table.postId),
]);

/** Bài một người đã ẩn khỏi bảng tin của mình; vẫn mở được bằng đường dẫn hay ở mục Đã lưu. */
export const cfopFeedHiddenPosts = mysqlTable("cfop_feed_hidden_posts", {
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  postId: int("postId").notNull().references(() => cfopFeedPosts.id, { onDelete: "cascade" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.accountId, table.postId], name: "cfop_feed_hidden_posts_pk" }),
  index("cfop_feed_hidden_posts_post_idx").on(table.postId),
]);

export const cfopFeedComments = mysqlTable("cfop_feed_comments", {
  id: int("id").autoincrement().primaryKey(),
  postId: int("postId").notNull().references(() => cfopFeedPosts.id, { onDelete: "cascade" }),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  content: varchar("content", { length: 500 }).notNull(),
  // Người được nhắc tên (@Tên) trong bình luận: [{ id, name }], name là tên lúc nhắc để tô đậm đúng chữ trong content.
  mentions: json("mentions"),
  // Trả lời một bình luận gốc (chỉ một tầng); xoá bình luận gốc thì xoá luôn các câu trả lời.
  parentId: int("parentId"),
  likeCount: int("likeCount").default(0).notNull(),
  hiddenAt: timestamp("hiddenAt"),
  editedAt: timestamp("editedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  index("cfop_feed_comments_post_idx").on(table.postId, table.id),
  index("cfop_feed_comments_account_idx").on(table.accountId),
  index("cfop_feed_comments_parent_idx").on(table.parentId),
  foreignKey({ name: "cfop_feed_comments_parent_fk", columns: [table.parentId], foreignColumns: [table.id] }).onDelete("cascade"),
]);

export const cfopFeedCommentLikes = mysqlTable("cfop_feed_comment_likes", {
  commentId: int("commentId").notNull().references(() => cfopFeedComments.id, { onDelete: "cascade" }),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.commentId, table.accountId], name: "cfop_feed_comment_likes_pk" }),
  index("cfop_feed_comment_likes_account_idx").on(table.accountId),
]);

/**
 * Kỷ lục cá nhân theo từng nội dung, tính lại trên server mỗi lần đồng bộ lịch sử bấm giờ
 * (cfop_account_cloud_states). Dùng cho bảng xếp hạng bạn bè. `*SourceIds` là id các lượt giải
 * tạo nên kỷ lục: khi những lượt đó đã trôi khỏi 500 lượt gần nhất mà không bị xoá thì giữ kỷ lục cũ.
 */
export const cfopPersonalBests = mysqlTable("cfop_personal_bests", {
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  eventId: varchar("eventId", { length: 10 }).notNull(),
  singleMs: int("singleMs"),
  singleSourceIds: json("singleSourceIds"),
  averageMs: int("averageMs"),
  averageSourceIds: json("averageSourceIds"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.accountId, table.eventId], name: "cfop_personal_bests_pk" }),
  index("cfop_personal_bests_event_idx").on(table.eventId),
]);

/** Bản đồng bộ (revision của cloud state) đã được tính kỷ lục, để không tính lại lần nữa. */
export const cfopPersonalBestSyncs = mysqlTable("cfop_personal_best_syncs", {
  accountId: int("accountId").primaryKey().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  revision: int("revision").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Lời mời bạn bè vào phòng thi đấu. Mời lại cùng người cùng phòng thì làm mới lời mời cũ. */
export const cfopRoomInvites = mysqlTable("cfop_room_invites", {
  id: int("id").autoincrement().primaryKey(),
  roomId: int("roomId").notNull().references(() => cfopCompetitionRooms.id, { onDelete: "cascade" }),
  fromAccountId: int("fromAccountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  toAccountId: int("toAccountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  dismissedAt: timestamp("dismissedAt"),
}, (table) => [
  uniqueIndex("cfop_room_invites_room_to_unique").on(table.roomId, table.toAccountId),
  index("cfop_room_invites_to_idx").on(table.toAccountId, table.createdAt),
]);

/**
 * Nhóm, câu lạc bộ. joinPolicy "open": ai cũng vào được; "invite": chỉ vào khi được mời.
 * Chủ nhóm luôn có một dòng role "owner" trong cfop_group_members.
 */
export const cfopGroups = mysqlTable("cfop_groups", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 60 }).notNull(),
  description: varchar("description", { length: 300 }).default("").notNull(),
  joinPolicy: varchar("joinPolicy", { length: 8 }).default("open").notNull(),
  ownerId: int("ownerId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  // Số thành viên, đếm lại từ cfop_group_members mỗi khi có người vào hay rời nhóm.
  memberCount: int("memberCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [
  index("cfop_groups_owner_idx").on(table.ownerId),
  // Tìm chữ trong tên nhóm: index FULLTEXT ngram cfop_groups_name_ft, tạo tay trong migration 0046.
  index("cfop_groups_name_idx").on(table.name),
  index("cfop_groups_member_count_idx").on(table.memberCount, table.id),
]);

/** Thành viên nhóm. role: "owner" | "admin" | "member". */
export const cfopGroupMembers = mysqlTable("cfop_group_members", {
  groupId: int("groupId").notNull().references(() => cfopGroups.id, { onDelete: "cascade" }),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  role: varchar("role", { length: 8 }).default("member").notNull(),
  joinedAt: timestamp("joinedAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.groupId, table.accountId], name: "cfop_group_members_pk" }),
  index("cfop_group_members_account_idx").on(table.accountId),
]);

/** Buổi tập (offline hay online) do thành viên nhóm hẹn; thành viên bấm Tham gia. */
export const cfopGroupEvents = mysqlTable("cfop_group_events", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull().references(() => cfopGroups.id, { onDelete: "cascade" }),
  creatorId: int("creatorId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 80 }).notNull(),
  place: varchar("place", { length: 120 }).default("").notNull(),
  startsAt: timestamp("startsAt").notNull(),
  // Số người tham gia, đổi cùng lúc với cfop_group_event_rsvps trong một transaction.
  goingCount: int("goingCount").default(0).notNull(),
  // Đã gửi lời nhắc trước giờ tập cho người tham gia lúc nào; null là chưa nhắc.
  remindedAt: timestamp("remindedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  index("cfop_group_events_group_starts_idx").on(table.groupId, table.startsAt),
  index("cfop_group_events_remind_idx").on(table.remindedAt, table.startsAt),
  index("cfop_group_events_creator_idx").on(table.creatorId),
]);

export const cfopGroupEventRsvps = mysqlTable("cfop_group_event_rsvps", {
  eventId: int("eventId").notNull().references(() => cfopGroupEvents.id, { onDelete: "cascade" }),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.eventId, table.accountId], name: "cfop_group_event_rsvps_pk" }),
  index("cfop_group_event_rsvps_account_idx").on(table.accountId),
]);

/** Lời mời vào nhóm. Mời lại cùng người thì làm mới lời mời cũ; vào nhóm hay bỏ qua thì xoá. */
export const cfopGroupInvites = mysqlTable("cfop_group_invites", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull().references(() => cfopGroups.id, { onDelete: "cascade" }),
  fromAccountId: int("fromAccountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  toAccountId: int("toAccountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("cfop_group_invites_group_to_unique").on(table.groupId, table.toAccountId),
  index("cfop_group_invites_to_idx").on(table.toAccountId, table.createdAt),
]);

/**
 * Cuộc trò chuyện: giữa hai người (accountA < accountB) hoặc chat của một nhóm (groupId).
 * lastMessageAt rỗng nghĩa là chưa ai nhắn gì, không hiện trong danh sách tin nhắn.
 */
export const cfopConversations = mysqlTable("cfop_conversations", {
  id: int("id").autoincrement().primaryKey(),
  kind: varchar("kind", { length: 8 }).notNull(),
  accountA: int("accountA").references(() => cfopAccounts.id, { onDelete: "cascade" }),
  accountB: int("accountB").references(() => cfopAccounts.id, { onDelete: "cascade" }),
  groupId: int("groupId").references(() => cfopGroups.id, { onDelete: "cascade" }),
  lastMessageAt: timestamp("lastMessageAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("cfop_conversations_pair_unique").on(table.accountA, table.accountB),
  uniqueIndex("cfop_conversations_group_unique").on(table.groupId),
  index("cfop_conversations_b_idx").on(table.accountB),
]);

/** Tin nhắn chỉ có chữ và emoji, giữ mãi. hiddenAt do quản trị viên ẩn sau khi có người báo cáo. */
export const cfopMessages = mysqlTable("cfop_messages", {
  id: int("id").autoincrement().primaryKey(),
  conversationId: int("conversationId").notNull().references(() => cfopConversations.id, { onDelete: "cascade" }),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  content: varchar("content", { length: 1000 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  hiddenAt: timestamp("hiddenAt"),
  // Người gửi thu hồi tin: mọi người chỉ thấy "đã thu hồi"; nội dung bị xoá trừ khi tin đang bị báo cáo.
  recalledAt: timestamp("recalledAt"),
  // Tin này trả lời tin nào trong cùng cuộc trò chuyện. Không gắn khoá ngoại: tin gốc mất thì chỉ hiện là không còn.
  replyToId: int("replyToId"),
  // Người được nhắc tên bằng "@Tên" trong chat nhóm: [{ id, name }], rỗng khi không nhắc ai.
  mentions: json("mentions"),
  // Tin được chuyển tiếp từ một cuộc trò chuyện khác; không giữ tin gốc để khỏi lộ cuộc trò chuyện đó.
  forwarded: boolean("forwarded").default(false).notNull(),
  // Người gửi sửa chữ trong tin lần cuối lúc nào; chỉ sửa được ít phút sau khi gửi.
  editedAt: timestamp("editedAt"),
}, (table) => [
  index("cfop_messages_conversation_idx").on(table.conversationId, table.id),
  index("cfop_messages_account_idx").on(table.accountId, table.createdAt),
]);

/**
 * Ảnh gửi trong tin nhắn, mỗi tin tối đa một ảnh, lưu ngay trong MySQL như ảnh bài viết.
 * Mở qua /api/chat-image/:token, chỉ người đọc được cuộc trò chuyện (và quản trị viên) mới xem được.
 */
export const cfopMessageImages = mysqlTable("cfop_message_images", {
  id: int("id").autoincrement().primaryKey(),
  messageId: int("messageId").notNull().unique().references(() => cfopMessages.id, { onDelete: "cascade" }),
  token: varchar("token", { length: 32 }).notNull().unique(),
  image: mediumtext("image").notNull(),
  width: int("width").notNull(),
  height: int("height").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** Cảm xúc thả vào tin nhắn: mỗi người một cảm xúc cho mỗi tin, chọn lại thì đổi. */
export const cfopMessageReactions = mysqlTable("cfop_message_reactions", {
  messageId: int("messageId").notNull().references(() => cfopMessages.id, { onDelete: "cascade" }),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  reaction: varchar("reaction", { length: 8 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.messageId, table.accountId], name: "cfop_message_reactions_pk" }),
  index("cfop_message_reactions_account_idx").on(table.accountId),
]);

/**
 * Tin được ghim ở đầu cuộc trò chuyện, tối đa CHAT_PINS_MAX tin; ghim thêm thì tin ghim cũ nhất tự bỏ.
 * Tin bị ẩn hay thu hồi thì không hiện nữa và được dọn ở lần ghim sau.
 */
export const cfopMessagePins = mysqlTable("cfop_message_pins", {
  messageId: int("messageId").primaryKey().references(() => cfopMessages.id, { onDelete: "cascade" }),
  conversationId: int("conversationId").notNull().references(() => cfopConversations.id, { onDelete: "cascade" }),
  pinnedBy: int("pinnedBy").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  pinnedAt: timestamp("pinnedAt").defaultNow().notNull(),
}, (table) => [
  index("cfop_message_pins_conversation_idx").on(table.conversationId, table.pinnedAt),
]);

/** Tin cuối cùng mỗi người đã xem trong một cuộc trò chuyện. */
export const cfopConversationReads = mysqlTable("cfop_conversation_reads", {
  conversationId: int("conversationId").notNull().references(() => cfopConversations.id, { onDelete: "cascade" }),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  lastReadMessageId: int("lastReadMessageId").default(0).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.conversationId, table.accountId] }),
  index("cfop_conversation_reads_account_idx").on(table.accountId),
]);

/** Người tắt thông báo một cuộc trò chuyện. mutedUntil rỗng là tắt cho tới khi tự bật lại. */
export const cfopConversationMutes = mysqlTable("cfop_conversation_mutes", {
  conversationId: int("conversationId").notNull().references(() => cfopConversations.id, { onDelete: "cascade" }),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  mutedUntil: timestamp("mutedUntil"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.conversationId, table.accountId] }),
  index("cfop_conversation_mutes_account_idx").on(table.accountId),
]);

/**
 * Thông báo cộng đồng trong chuông. Những sự việc cùng groupKey (vd mọi lượt thích một bài) gộp vào một dòng:
 * count đếm số lần từ lúc người nhận đọc lần trước, actorId là người gần nhất. refId là bài, nhóm, phòng hay cuộc trò chuyện.
 */
export const cfopNotifications = mysqlTable("cfop_notifications", {
  id: int("id").autoincrement().primaryKey(),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  kind: varchar("kind", { length: 16 }).notNull(),
  groupKey: varchar("groupKey", { length: 48 }).notNull(),
  actorId: int("actorId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  refId: int("refId"),
  count: int("count").default(1).notNull(),
  snippet: varchar("snippet", { length: 160 }).default("").notNull(),
  readAt: bigint("readAt", { mode: "number" }),
  updatedAt: bigint("updatedAt", { mode: "number" }).notNull(),
}, (table) => [
  uniqueIndex("cfop_notifications_group_unique").on(table.accountId, table.groupKey),
  index("cfop_notifications_recent_idx").on(table.accountId, table.updatedAt),
  index("cfop_notifications_actor_idx").on(table.actorId),
]);

/** Loại thông báo cộng đồng người dùng đã tắt, cách nhau bằng dấu phẩy. Không có dòng là bật hết. */
export const cfopNotificationSettings = mysqlTable("cfop_notification_settings", {
  accountId: int("accountId").primaryKey().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  disabled: varchar("disabled", { length: 255 }).default("").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/**
 * Giải WCA (đã thi và đã đăng ký) của từng tài khoản đã liên kết WCA ID, chép từ API công khai của WCA
 * để gợi ý kết bạn với người cùng giải. Làm mới khi người đó mở trang có dữ liệu giải của mình.
 */
export const cfopWcaCompetitionLinks = mysqlTable("cfop_wca_competition_links", {
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  competitionId: varchar("competitionId", { length: 48 }).notNull(),
  name: varchar("name", { length: 128 }).notNull(),
  startDate: varchar("startDate", { length: 10 }).notNull(),
}, (table) => [
  primaryKey({ columns: [table.accountId, table.competitionId], name: "cfop_wca_competition_links_pk" }),
  index("cfop_wca_competition_links_competition_idx").on(table.competitionId),
]);

/** Lần chép danh sách giải WCA gần nhất của một tài khoản, để không gọi WCA quá thường. */
export const cfopWcaCompetitionSyncs = mysqlTable("cfop_wca_competition_syncs", {
  accountId: int("accountId").primaryKey().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  wcaId: varchar("wcaId", { length: 10 }).notNull(),
  syncedAt: bigint("syncedAt", { mode: "number" }).notNull(),
});

/** Người đã bấm Ẩn trên một gợi ý kết bạn; gợi ý đó không hiện lại. */
export const cfopSuggestionDismissals = mysqlTable("cfop_suggestion_dismissals", {
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  targetId: int("targetId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.accountId, table.targetId], name: "cfop_suggestion_dismissals_pk" }),
]);

/** Một dòng duy nhất: khóa công khai để mã hóa bản sao lưu và kết quả lần sao lưu gần nhất. */
export const cfopBackupState = mysqlTable("cfop_backup_state", {
  id: int("id").primaryKey(),
  publicKey: text("publicKey"),
  keyCreatedAt: bigint("keyCreatedAt", { mode: "number" }),
  lastAttemptAt: bigint("lastAttemptAt", { mode: "number" }),
  lastSuccessAt: bigint("lastSuccessAt", { mode: "number" }),
  lastSizeBytes: int("lastSizeBytes"),
  lastError: varchar("lastError", { length: 200 }),
});

/** Đề cử của giải năm Cubing Awards, do quản trị viên thêm. Đề cử là người, video hay cube nên không gắn với tài khoản. */
export const cfopAwardNominees = mysqlTable("cfop_award_nominees", {
  id: int("id").autoincrement().primaryKey(),
  year: int("year").notNull(),
  category: varchar("category", { length: 16 }).notNull(),
  name: varchar("name", { length: 80 }).notNull(),
  note: varchar("note", { length: 200 }).default("").notNull(),
  url: varchar("url", { length: 300 }).default("").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("cfop_award_nominees_year_idx").on(table.year, table.category)]);

/** Phiếu bầu giải năm: mỗi tài khoản một phiếu cho mỗi hạng mục, đổi được tới khi đóng bầu chọn. */
export const cfopAwardVotes = mysqlTable("cfop_award_votes", {
  year: int("year").notNull(),
  category: varchar("category", { length: 16 }).notNull(),
  voterId: int("voterId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  nomineeId: int("nomineeId").notNull().references(() => cfopAwardNominees.id, { onDelete: "cascade" }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.year, table.category, table.voterId], name: "cfop_award_votes_pk" }),
  index("cfop_award_votes_voter_idx").on(table.voterId),
  index("cfop_award_votes_nominee_idx").on(table.nomineeId),
]);

/** Năm đã chốt giải. Có dòng ở đây thì danh sách người thắng của năm đó không tính lại nữa. */
export const cfopAwardSeasons = mysqlTable("cfop_award_seasons", {
  year: int("year").primaryKey(),
  closedAt: timestamp("closedAt").defaultNow().notNull(),
});

/** Kết quả các năm đã chốt. Giải web trao gắn với tài khoản, giải bầu chọn lưu tên đề cử; bằng điểm thì cùng nhận. */
export const cfopAwardWinners = mysqlTable("cfop_award_winners", {
  id: int("id").autoincrement().primaryKey(),
  year: int("year").notNull(),
  category: varchar("category", { length: 16 }).notNull(),
  accountId: int("accountId").references(() => cfopAccounts.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 80 }),
  // Số liệu đạt giải: mili giây, số ngày, phần vạn tiến bộ, số ván thắng, số cảm xúc hoặc số phiếu tùy hạng mục.
  value: int("value").notNull(),
  // Chỉ dùng cho giải bài viết; không khóa ngoại để xóa bài không làm mất giải.
  postId: int("postId"),
}, (table) => [
  index("cfop_award_winners_year_idx").on(table.year),
  index("cfop_award_winners_account_idx").on(table.accountId),
]);

/** Giải có người đoán podium. Tạo khi có dự đoán đầu tiên; `settledAt` có giá trị khi đã chấm xong hoặc bỏ chấm. */
export const cfopPodiumContests = mysqlTable("cfop_podium_contests", {
  id: int("id").autoincrement().primaryKey(),
  competitionId: varchar("competitionId", { length: 40 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  startDate: varchar("startDate", { length: 10 }).notNull(),
  endDate: varchar("endDate", { length: 10 }).notNull(),
  // Mốc (ms) khoá dự đoán.
  lockAt: bigint("lockAt", { mode: "number" }).notNull(),
  settledAt: bigint("settledAt", { mode: "number" }),
}, (table) => [index("cfop_podium_contests_open_idx").on(table.settledAt, table.lockAt)]);

/** Dự đoán của một người cho một nội dung. `points` để trống tới khi nội dung đó được chấm. */
export const cfopPodiumPicks = mysqlTable("cfop_podium_picks", {
  contestId: int("contestId").notNull().references(() => cfopPodiumContests.id, { onDelete: "cascade" }),
  eventId: varchar("eventId", { length: 8 }).notNull(),
  accountId: int("accountId").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  // JSON [{name, wcaId}] theo thứ tự hạng 1, 2, 3.
  picks: varchar("picks", { length: 600 }).notNull(),
  points: int("points"),
  perfect: boolean("perfect").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.contestId, table.eventId, table.accountId], name: "cfop_podium_picks_pk" }),
  index("cfop_podium_picks_account_idx").on(table.accountId),
]);

/** Podium thật của một nội dung, lấy từ WCA Live hoặc kết quả chính thức. */
export const cfopPodiumResults = mysqlTable("cfop_podium_results", {
  contestId: int("contestId").notNull().references(() => cfopPodiumContests.id, { onDelete: "cascade" }),
  eventId: varchar("eventId", { length: 8 }).notNull(),
  // JSON [{name, wcaId, position}].
  podium: varchar("podium", { length: 900 }).notNull(),
  scoredAt: bigint("scoredAt", { mode: "number" }).notNull(),
}, (table) => [primaryKey({ columns: [table.contestId, table.eventId], name: "cfop_podium_results_pk" })]);

/**
 * Giải CLB offline (không chính thức): chủ nhóm hay quản trị viên tạo, nhập thời gian tại chỗ.
 * events là JSON [{eventId, format}]; thứ hạng tính lúc xem, không lưu.
 */
export const cfopGroupComps = mysqlTable("cfop_club_comps", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull().references(() => cfopGroups.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 80 }).notNull(),
  heldOn: varchar("heldOn", { length: 10 }).notNull(),
  events: varchar("events", { length: 800 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  index("cfop_club_comps_group_idx").on(table.groupId, table.heldOn),
]);

/** Người thi trong một giải CLB: chỉ là tên, không cần có tài khoản. */
export const cfopGroupCompCompetitors = mysqlTable("cfop_club_people", {
  id: int("id").autoincrement().primaryKey(),
  compId: int("compId").notNull().references(() => cfopGroupComps.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 40 }).notNull(),
}, (table) => [
  index("cfop_club_people_comp_idx").on(table.compId),
]);

/** Các lượt của một người ở một nội dung; attempts là JSON, mỗi ô {ms, penalty} hoặc null. */
export const cfopGroupCompResults = mysqlTable("cfop_club_results", {
  compId: int("compId").notNull().references(() => cfopGroupComps.id, { onDelete: "cascade" }),
  competitorId: int("competitorId").notNull().references(() => cfopGroupCompCompetitors.id, { onDelete: "cascade" }),
  eventId: varchar("eventId", { length: 8 }).notNull(),
  attempts: varchar("attempts", { length: 200 }).notNull(),
}, (table) => [
  primaryKey({ columns: [table.competitorId, table.eventId], name: "cfop_club_results_pk" }),
  index("cfop_club_results_comp_idx").on(table.compId),
]);

// Review-only ranked storage: not connected to a production router/worker.
export const cfopRankedGuard = mysqlTable("cfop_ranked_guard", { id: int("id").primaryKey() });
export const cfopRankedQueue = mysqlTable("cfop_ranked_queue", {
  accountId: int("accountId").primaryKey().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  requestId: varchar("requestId", { length: 36 }).notNull().unique(),
  generation: int("generation").notNull(), seasonId: varchar("seasonId", { length: 80 }).notNull(),
  enqueuedAt: bigint("enqueuedAt", { mode: "number" }).notNull(), expiresAt: bigint("expiresAt", { mode: "number" }).notNull(),
  state: mysqlEnum("state", ["queued", "reserved", "cancelled"]).notNull(),
  reservationId: varchar("reservationId", { length: 64 }),
}, t => [index("cfop_ranked_queue_state_age_idx").on(t.seasonId, t.state, t.enqueuedAt, t.accountId)]);
export const cfopRankedOffers = mysqlTable("cfop_ranked_offers", {
  id: varchar("id", { length: 64 }).primaryKey(),
  accountA: int("accountA").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  accountB: int("accountB").notNull().references(() => cfopAccounts.id, { onDelete: "cascade" }),
  createdAt: bigint("createdAt", { mode: "number" }).notNull(), acceptBy: bigint("acceptBy", { mode: "number" }).notNull(),
  state: mysqlEnum("state", ["pending", "ticketed", "cancelled", "expired"]).notNull(),
  proposal: json("proposal").$type<import("../server/services/rankedMatchmaking").MatchProposal>().notNull(),
  acceptances: json("acceptances").$type<import("../server/services/rankedMatchmaking").ReservationRecord["acceptances"]>().notNull(),
  ticketIntentId: varchar("ticketIntentId", { length: 36 }).unique(),
}, t => [
  index("cfop_ranked_offers_a_idx").on(t.accountA, t.state, t.createdAt),
  index("cfop_ranked_offers_b_idx").on(t.accountB, t.state, t.createdAt),
  index("cfop_ranked_offers_expiry_idx").on(t.state, t.acceptBy),
]);
// Nullable identifying references permit ordinary account deletion; the room
// stays fenced until it is removed. A ticket is not verified solve evidence.
export const cfopRankedTickets = mysqlTable("cfop_ranked_tickets", {
  id: varchar("id", { length: 36 }).primaryKey(), intentId: varchar("intentId", { length: 36 }).notNull().unique(),
  offerId: varchar("offerId", { length: 64 }).unique().references(() => cfopRankedOffers.id, { onDelete: "set null" }),
  roomId: int("roomId").notNull().unique().references(() => cfopCompetitionRooms.id, { onDelete: "cascade" }),
  accountA: int("accountA").references(() => cfopAccounts.id, { onDelete: "set null" }),
  accountB: int("accountB").references(() => cfopAccounts.id, { onDelete: "set null" }),
  seasonId: varchar("seasonId", { length: 80 }).notNull(), rules: varchar("rules", { length: 40 }).notNull(),
  origin: mysqlEnum("origin", ["matchmaker"]).notNull(), createdAt: bigint("createdAt", { mode: "number" }).notNull(),
});
