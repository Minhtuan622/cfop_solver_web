import { cleanNickname, GUEST_NICKNAME_MAX, GUEST_NICKNAME_MIN } from "../../shared/roomGuest";
import { EXPORT_EVENT_IDS } from "../../shared/wcaExport";
import { z } from "zod";
import { DEFAULT_TIMER_EVENT, TIMER_EVENT_IDS } from "../../shared/timerEvents";
import { SOLVE_HISTORY_LIMIT, SOLVE_TOMBSTONE_LIMIT } from "../../shared/solveHistoryLimits";

export const MAX_CLOUD_TIMER_ENTRIES = SOLVE_HISTORY_LIMIT;
export const MAX_CLOUD_TIMER_TOMBSTONES = SOLVE_TOMBSTONE_LIMIT;

export const MIN_ELAPSED_MS = 250;

export const passwordInput = z.string().min(10, "Mật khẩu cần ít nhất 10 ký tự.").max(128, "Mật khẩu quá dài.");
export const credentialsInput = z.object({ email: z.string().trim().email("Email không hợp lệ.").max(320), password: passwordInput });
/**
 * Mili giây từ bộ bấm giờ: client cũ gửi số lẻ (performance.now), nên làm tròn trước khi kiểm số nguyên.
 */
export const wholeMs = (min: number, max: number) => z.number().transform(value => Math.round(value)).pipe(z.number().int().min(min).max(max));

export const profileInput = z.object({ displayName: z.string().trim().min(2, "Tên hiển thị cần ít nhất 2 ký tự.").max(80), bio: z.string().trim().max(280, "Giới thiệu tối đa 280 ký tự."), goalMs: z.number().int().min(1_000, "Mục tiêu cần ít nhất 1 giây.").max(3_600_000, "Mục tiêu tối đa 60 phút.").nullable() });
export const cloudStateInput = z.object({
  schema: z.literal("cfop-account-cloud-state"),
  schemaVersion: z.union([z.literal(1), z.literal(2)]).optional(),
  version: z.union([z.literal(1), z.literal(2)]).optional(),
  baseVersion: z.number().int().nonnegative().nullable().optional(),
  /** Tài khoản mà trang nghĩ mình đang đồng bộ; khác với phiên đăng nhập thì từ chối. */
  accountId: z.number().int().positive().optional(),
  capturedAt: z.number().int().nonnegative(),
  timer: z.array(z.unknown()).max(MAX_CLOUD_TIMER_ENTRIES + MAX_CLOUD_TIMER_TOMBSTONES),
  sessions: z.array(z.unknown()).max(250).optional(),
  cubes: z.array(z.unknown()).max(80).optional(),
  lastLayer: z.object({ study: z.unknown(), masteredCaseKeys: z.array(z.string().max(120)).max(1800) }),
  appearance: z.object({ style: z.string().max(24), updatedAt: z.number().int().nonnegative() }).optional(),
  wardrobe: z.object({ owned: z.array(z.string().max(24)).max(64), worn: z.record(z.string().max(12), z.string().max(24)), openedDay: z.string().max(10), updatedAt: z.number().int().nonnegative() }).optional(),
  layout: z.record(z.string().max(40), z.unknown()).refine(value => Object.keys(value).length <= 30, "Too many layout pages").optional(),
  bldProfile: z.unknown(),
  bldLearningPath: z.unknown(),
  customAlgorithms: z.record(z.string().max(64), z.object({ algorithm: z.string().max(600), updatedAt: z.number().int().nonnegative() })).refine(value => Object.keys(value).length <= 2000, "Too many custom algorithms").optional(),
  cfop: z.object({ study: z.unknown(), masteredCaseKeys: z.array(z.string().max(120)).max(1800) }).optional(),
  bldStudy: z.object({ study: z.unknown(), masteredCaseKeys: z.array(z.string().max(120)).max(6000) }).optional(),
  twoByTwo: z.object({ study: z.unknown(), masteredCaseKeys: z.array(z.string().max(120)).max(1800) }).optional(),
  pyraminx: z.object({ study: z.unknown(), masteredCaseKeys: z.array(z.string().max(120)).max(1800) }).optional(),
  skewb: z.object({ study: z.unknown(), masteredCaseKeys: z.array(z.string().max(120)).max(1800) }).optional(),
  roux: z.object({ study: z.unknown(), masteredCaseKeys: z.array(z.string().max(120)).max(1800) }).optional(),
  sq1: z.object({ study: z.unknown(), masteredCaseKeys: z.array(z.string().max(120)).max(1800) }).optional(),
  parity: z.object({ study: z.unknown(), masteredCaseKeys: z.array(z.string().max(120)).max(1800) }).optional(),
  l2e: z.object({ study: z.unknown(), masteredCaseKeys: z.array(z.string().max(120)).max(1800) }).optional(),
  l3t: z.object({ study: z.unknown(), masteredCaseKeys: z.array(z.string().max(120)).max(1800) }).optional(),
  l3t2: z.object({ study: z.unknown(), masteredCaseKeys: z.array(z.string().max(120)).max(1800) }).optional(),
});
export const roomCodeInput = z.object({ code: z.string().trim().min(4).max(10) });
export const guestJoinInput = roomCodeInput.extend({ nickname: z.string().max(80).transform(cleanNickname).pipe(z.string().min(GUEST_NICKNAME_MIN, "Biệt danh cần ít nhất 2 ký tự.").max(GUEST_NICKNAME_MAX, "Biệt danh tối đa 24 ký tự.")) });
export const roomGuestSettingInput = roomCodeInput.extend({ allowGuests: z.boolean() });
/** Số âm là khách (xem `server/db/competition.ts`). */
export const participantTargetInput = roomCodeInput.extend({ accountId: z.number().int().refine(value => value !== 0) });
export const createRoomInput = z.object({ name: z.string().trim().min(2, "Tên phòng cần ít nhất 2 ký tự.").max(80), maxPlayers: z.number().int().min(2).max(16).default(8), format: z.enum(["best_of_3", "ao5", "ao12", "free"]).default("ao5"), eventId: z.enum(TIMER_EVENT_IDS).default(DEFAULT_TIMER_EVENT), multiBlindCubes: z.number().int().min(2).max(99).default(2) });
export const resultInput = roomCodeInput.extend({ roundId: z.number().int().positive(), elapsedMs: wholeMs(0, 3_600_000), inspectionMs: wholeMs(0, 60_000), penalty: z.enum(["none", "+2", "DNF"]), multiBlind: z.object({ attempted: z.number().int().min(2).max(99), solved: z.number().int().min(0).max(99) }).optional() })
  .refine((input) => input.elapsedMs >= MIN_ELAPSED_MS, { message: "Thời gian giải quá ngắn để có thể thật. Nếu lỡ tay bấm dừng, chọn DNF rồi nộp." });
export const messageInput = roomCodeInput.extend({ content: z.string().trim().min(1, "Tin nhắn không được để trống.").max(500, "Tin nhắn tối đa 500 ký tự.") });
export const memberTargetInput = roomCodeInput.extend({ accountId: z.number().int().positive() });
export const removeSpectatorInput = memberTargetInput.extend({ reason: z.string().trim().min(3, "Hãy nêu lý do loại người xem (ít nhất 3 ký tự).").max(280, "Lý do tối đa 280 ký tự.") });
export const leaderboardInput = z.object({ period: z.enum(["week", "month"]), eventId: z.enum(TIMER_EVENT_IDS).nullable().optional() });
export const wcaCalendarInput = z.object({ start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày phải theo YYYY-MM-DD."), end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày phải theo YYYY-MM-DD."), countryIso2: z.string().trim().length(2).transform((value) => value.toUpperCase()).nullable().optional() });
export const wcaCompetitionIdInput = z.object({ id: z.string().trim().regex(/^[A-Za-z0-9]{3,40}$/, "Mã giải không hợp lệ.") });
export const wcaSearchInput = z.object({ q: z.string().trim().min(2, "Từ khoá cần ít nhất 2 ký tự.").max(60, "Từ khoá tối đa 60 ký tự.") });
export const wcaPsychSheetInput = wcaCompetitionIdInput.extend({ eventId: z.string().trim().regex(/^[a-z0-9]{3,8}$/, "Mã môn không hợp lệ.") });
export const wcaPersonInput = z.object({ wcaId: z.string().trim().min(1).max(10) });
export const wcaCompareInput = z.object({ a: z.string().trim().min(1).max(10), b: z.string().trim().min(1).max(10) });
/** Continents as the WCA names them in its records ("_Asia", "_North America", ...). */
export const WCA_CONTINENT_IDS = ["_Africa", "_Asia", "_Europe", "_North America", "_Oceania", "_South America"] as const;
export const wcaExportRankingInput = z.object({
  scope: z.union([z.literal("world"), z.string().regex(/^[A-Z]{2}$/), z.enum(WCA_CONTINENT_IDS)]),
  eventId: z.enum(EXPORT_EVENT_IDS),
  type: z.enum(["single", "average"]),
});
export const wcaScramblesInput = wcaCompetitionIdInput;
export const wcaRecordDetailInput = z.object({
  personId: z.string().trim().regex(/^\d{4}[A-Za-z]{4}\d{2}$/, "WCA ID cần theo dạng 2016ABCD01."),
  eventId: z.enum(EXPORT_EVENT_IDS),
  kind: z.enum(["single", "average"]),
  value: z.number().int().positive(),
});
export const wcaExportWrInput = z.object({ eventId: z.enum(EXPORT_EVENT_IDS), type: z.enum(["single", "average"]) });
export const wcaNearbyInput = z.object({
  countryIso2: z.string().trim().regex(/^[A-Za-z]{2}$/, "Mã quốc gia không hợp lệ.").transform((value) => value.toUpperCase()),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
});
