import { type BldProfile, normalizeBldProfile, readBldProfile, writeBldProfile } from "@/features/bld/lib";
import { readBldLearningPath, writeBldLearningPath, type BldLearningPathProgress } from "@/features/bld/lib";
import { mergeCustomAlgorithms, normalizeCustomAlgorithms, readCustomAlgorithms, writeCustomAlgorithms, type CfopCustomAlgorithms } from "@/features/cfop/lib/cfopCustomAlgorithms";
import { readCfopStudy, readMasteredCfopCaseKeys, type CfopStudyState, writeCfopStudy, writeMasteredCfopCaseKeys } from "@/features/cfop/lib/cfopStudy";
import { readBldStudy, readMasteredBldCaseKeys, type BldStudyState, writeBldStudy, writeMasteredBldCaseKeys } from "@/features/bld/lib/bldStudy";
import { readLastLayerStudy, readMasteredCaseKeys, type StudyState, writeLastLayerStudy, writeMasteredCaseKeys } from "@/features/last-layer/lib";
import { readTwoByTwoStudy, readMasteredTwoByTwoCaseKeys, type TwoByTwoStudyState, writeTwoByTwoStudy, writeMasteredTwoByTwoCaseKeys } from "@/features/twoByTwo/lib/twoByTwoStudy";
import { readPyraminxStudy, readMasteredPyraminxCaseKeys, type PyraminxStudyState, writePyraminxStudy, writeMasteredPyraminxCaseKeys } from "@/features/pyraminx/lib/pyraminxStudy";
import { readRouxStudy, readMasteredRouxCaseKeys, type RouxStudyState, writeRouxStudy, writeMasteredRouxCaseKeys } from "@/features/roux/lib/rouxStudy";
import { readSkewbStudy, readMasteredSkewbCaseKeys, type SkewbStudyState, writeSkewbStudy, writeMasteredSkewbCaseKeys } from "@/features/skewb/lib/skewbStudy";
import { readSquareOneStudy, readMasteredSquareOneCaseKeys, type SquareOneStudyState, writeSquareOneStudy, writeMasteredSquareOneCaseKeys } from "@/features/squareOne/lib/squareOneStudy";
import { readFourByFourParityStudy, readMasteredFourByFourParityCaseKeys, type FourByFourParityStudyState, writeFourByFourParityStudy, writeMasteredFourByFourParityCaseKeys } from "@/features/fourByFourParity/lib/fourByFourParityStudy";
import { readFiveByFiveL2EStudy, readMasteredFiveByFiveL2ECaseKeys, type FiveByFiveL2EStudyState, writeFiveByFiveL2EStudy, writeMasteredFiveByFiveL2ECaseKeys } from "@/features/fiveByFiveL2E/lib/l2eStudy";
import { readFtoL3tStudy, readMasteredFtoL3tCaseKeys, type FtoL3tStudyState, writeFtoL3tStudy, writeMasteredFtoL3tCaseKeys } from "@/features/ftoL3t/lib/l3tStudy";
import { readFto2LookL3tStudy, readMasteredFto2LookL3tCaseKeys, type Fto2LookL3tStudyState, writeFto2LookL3tStudy, writeMasteredFto2LookL3tCaseKeys } from "@/features/fto2LookL3t/lib/l2tStudy";
import { readStoredSolveHistory, SolveHistoryEntry, importSolveHistory, compactTombstone, MAX_SOLVE_TOMBSTONES, recordedTraceSequenceChanged } from "./solveHistory";
import { isTimerEventId, normalizeTimerEventId } from "./timerEvents";
import { CFOP_CLOUD_APPLIED_EVENT, readCfopCloudChangeAt } from "./cloudSyncSignal";
import { CLOUD_STATE_TARGET_BYTES, SOLVE_HISTORY_LIMIT } from "@shared/solveHistoryLimits";
import { mergeWardrobes, parseWardrobe, readWardrobe, writeWardrobe, type Wardrobe } from "./wardrobe";
import { mergeLayoutStores, readLayoutStore, writeLayoutStore } from "./layoutPrefs";
import { applyUiStyle, parseUiStyleRecord, readUiStyleRecord, saveUiStyleRecord, type UiStyleRecord } from "./uiStyle";
import { mergeCubes, normalizeCubes, readStoredCubes, writeCubes, type Cube } from "./cubes";
import { mergeSessions, normalizeSessions, readStoredSessions, writeSessions, type SolveSession } from "./solveSessions";

export type CfopCloudState = {
  schema: "cfop-account-cloud-state";
  schemaVersion: 1 | 2;
  capturedAt: number;
  timer: SolveHistoryEntry[];
  sessions?: SolveSession[];
  /** Sổ khối: khối đang chơi và lịch bảo dưỡng. */
  cubes?: Cube[];
  layout?: Record<string, unknown>;
  /** Phong cách giao diện đã chọn; bên có mốc chọn mới hơn thắng. */
  appearance?: UiStyleRecord;
  /** Đồ của linh vật đã mở từ lì xì và món đang mặc. */
  wardrobe?: Wardrobe;
  lastLayer: { study: StudyState; masteredCaseKeys: string[] };
  bldProfile: BldProfile;
  bldLearningPath: BldLearningPathProgress;
  /** Công thức riêng cho từng case CFOP, khoá theo id case. */
  customAlgorithms?: CfopCustomAlgorithms;
  /** Tiến độ ôn F2L, OLL, PLL, COLL, OLLCP và OH. */
  cfop?: { study: CfopStudyState; masteredCaseKeys: string[] };
  /** Lịch ôn công thức BLD. */
  bldStudy?: { study: BldStudyState; masteredCaseKeys: string[] };
  twoByTwo?: { study: TwoByTwoStudyState; masteredCaseKeys: string[] };
  pyraminx?: { study: PyraminxStudyState; masteredCaseKeys: string[] };
  skewb?: { study: SkewbStudyState; masteredCaseKeys: string[] };
  roux?: { study: RouxStudyState; masteredCaseKeys: string[] };
  sq1?: { study: SquareOneStudyState; masteredCaseKeys: string[] };
  parity?: { study: FourByFourParityStudyState; masteredCaseKeys: string[] };
  l2e?: { study: FiveByFiveL2EStudyState; masteredCaseKeys: string[] };
  l3t?: { study: FtoL3tStudyState; masteredCaseKeys: string[] };
  l3t2?: { study: Fto2LookL3tStudyState; masteredCaseKeys: string[] };
};

export const MAX_CLOUD_TIMER_ENTRIES = SOLVE_HISTORY_LIMIT;

const maxTimerEntries = MAX_CLOUD_TIMER_ENTRIES;
export const MAX_CLOUD_TIMER_TOMBSTONES = MAX_SOLVE_TOMBSTONES;

export const MAX_CLOUD_MOVE_TRACES = 200;

const byNewest = (left: SolveHistoryEntry, right: SolveHistoryEntry) => right.createdAt - left.createdAt;

function capTimerEntries(entries: SolveHistoryEntry[]) {
  const live = entries
    .filter(entry => !entry.deletedAt)
    .sort(byNewest)
    .slice(0, maxTimerEntries);
  const tombstones = entries
    .filter(entry => entry.deletedAt)
    .sort((left, right) => (right.deletedAt ?? 0) - (left.deletedAt ?? 0))
    .slice(0, MAX_CLOUD_TIMER_TOMBSTONES);
  return [...live, ...tombstones].sort(byNewest);
}

const utf8 = new TextEncoder();
const utf8Length = (value: unknown) => utf8.encode(JSON.stringify(value)).length;

/**
 * Bản gửi lên máy chủ. Vết từng nước chỉ giữ ở 200 lượt mới nhất cho nhẹ. Nếu vẫn quá lớn thì bản trên mây
 * bỏ bớt lượt cũ nhất cho vừa; máy này vẫn giữ đủ, và lần đồng bộ sau gộp lại theo id nên không mất lượt nào ở máy.
 */
export function cloudUploadState(state: CfopCloudState, targetBytes = CLOUD_STATE_TARGET_BYTES): CfopCloudState {
  let traces = 0;
  const live = state.timer
    .filter(entry => !entry.deletedAt)
    .sort(byNewest)
    .map(entry => {
      if (!entry.moveTimes) return entry;
      traces += 1;
      if (traces <= MAX_CLOUD_MOVE_TRACES) return entry;
      const { moveTimes: _dropped, ...rest } = entry;
      return rest;
    });
  const tombstones = state.timer.filter(entry => entry.deletedAt).map(compactTombstone);
  const compact = { ...state, timer: [...live, ...tombstones].sort(byNewest) };
  if (utf8Length(compact) <= targetBytes) return compact;
  let budget = targetBytes - utf8Length({ ...state, timer: tombstones });
  const kept: SolveHistoryEntry[] = [];
  for (const entry of live) {
    const size = utf8Length(entry) + 1;
    if (size > budget) break;
    budget -= size;
    kept.push(entry);
  }
  return { ...state, timer: [...kept, ...tombstones].sort(byNewest) };
}
const maxDrillAttempts = 600;

export function createCfopCloudState(now = Date.now()): CfopCloudState {
  return {
    schema: "cfop-account-cloud-state",
    schemaVersion: 2,
    capturedAt: readCfopCloudChangeAt() || 0,
    timer: capTimerEntries(readStoredSolveHistory()),
    sessions: readStoredSessions(),
    cubes: readStoredCubes(),
    layout: readLayoutStore(),
    appearance: readUiStyleRecord(),
    wardrobe: readWardrobe(),
    lastLayer: { study: readLastLayerStudy(), masteredCaseKeys: Array.from(readMasteredCaseKeys()) },
    bldProfile: readBldProfile(),
    bldLearningPath: readBldLearningPath(),
    customAlgorithms: readCustomAlgorithms(),
    cfop: {
      study: readCfopStudy(),
      masteredCaseKeys: Array.from(readMasteredCfopCaseKeys()),
    },
    bldStudy: {
      study: readBldStudy(),
      masteredCaseKeys: Array.from(readMasteredBldCaseKeys()),
    },
    twoByTwo: {
      study: readTwoByTwoStudy(),
      masteredCaseKeys: Array.from(readMasteredTwoByTwoCaseKeys()),
    },
    pyraminx: {
      study: readPyraminxStudy(),
      masteredCaseKeys: Array.from(readMasteredPyraminxCaseKeys()),
    },
    skewb: {
      study: readSkewbStudy(),
      masteredCaseKeys: Array.from(readMasteredSkewbCaseKeys()),
    },
    roux: {
      study: readRouxStudy(),
      masteredCaseKeys: Array.from(readMasteredRouxCaseKeys()),
    },
    sq1: {
      study: readSquareOneStudy(),
      masteredCaseKeys: Array.from(readMasteredSquareOneCaseKeys()),
    },
    parity: {
      study: readFourByFourParityStudy(),
      masteredCaseKeys: Array.from(readMasteredFourByFourParityCaseKeys()),
    },
    l2e: {
      study: readFiveByFiveL2EStudy(),
      masteredCaseKeys: Array.from(readMasteredFiveByFiveL2ECaseKeys()),
    },
    l3t: {
      study: readFtoL3tStudy(),
      masteredCaseKeys: Array.from(readMasteredFtoL3tCaseKeys()),
    },
    l3t2: {
      study: readFto2LookL3tStudy(),
      masteredCaseKeys: Array.from(readMasteredFto2LookL3tCaseKeys()),
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> { return Boolean(value) && typeof value === "object" && !Array.isArray(value); }

export function parseCfopCloudState(value: unknown): CfopCloudState | null {
  if (!isRecord(value) || value.schema !== "cfop-account-cloud-state" || !Array.isArray(value.timer) || !isRecord(value.lastLayer)) return null;
  const rawVersion = value.schemaVersion ?? value.version;
  if (rawVersion !== 1 && rawVersion !== 2) return null;
  const lastLayer = value.lastLayer;
  if (!Array.isArray(lastLayer.masteredCaseKeys)) return null;
  const state = value as unknown as CfopCloudState;
  state.schemaVersion = rawVersion;
  return Number.isFinite(state.capturedAt) && state.capturedAt >= 0 ? state : null;
}

function newest<T extends { createdAt?: number }>(left: T, right: T, preferRight: boolean) {
  const leftTime = left.createdAt ?? 0;
  const rightTime = right.createdAt ?? 0;
  return rightTime > leftTime || (rightTime === leftTime && preferRight) ? right : left;
}

function hasTraceIdentity(entry: SolveHistoryEntry) {
  return Number.isFinite(entry.createdAt) &&
    typeof entry.input === "string" && typeof entry.solution === "string" &&
    (entry.inputKind === "scramble" || entry.inputKind === "state") &&
    (entry.source === undefined || entry.source === "manual" || entry.source === "bluetooth" ||
      entry.source === "smartcube" || entry.source === "video") &&
    (entry.eventId === undefined || isTimerEventId(entry.eventId));
}

function sameRecordedTrace(chosen: SolveHistoryEntry, other: SolveHistoryEntry) {
  // Cloud timer rows are not normalized until import; malformed identity means no trace recovery.
  if (!hasTraceIdentity(chosen) || !hasTraceIdentity(other)) return false;
  if (chosen.createdAt !== other.createdAt || chosen.source !== other.source ||
      chosen.inputKind !== other.inputKind || normalizeTimerEventId(chosen.eventId) !== normalizeTimerEventId(other.eventId) ||
      chosen.solution !== other.solution) return false;
  if (chosen.source === "smartcube" || chosen.source === "video") {
    return !recordedTraceSequenceChanged(other, { input: chosen.input });
  }
  return chosen.input === other.input;
}

function mergeTimer(local: SolveHistoryEntry[], remote: SolveHistoryEntry[], preferLocal: boolean) {
  const byId = new Map<string, SolveHistoryEntry>();
  for (const entry of remote) byId.set(entry.id, entry);
  for (const entry of local) {
    const existing = byId.get(entry.id);
    if (!existing) {
      byId.set(entry.id, entry);
      continue;
    }
    const localDeleted = !!entry.deletedAt;
    const remoteDeleted = !!existing.deletedAt;
    if (localDeleted || remoteDeleted) {
      const tombstone = localDeleted && (!remoteDeleted || (entry.deletedAt ?? 0) >= (existing.deletedAt ?? 0)) ? entry : existing;
      byId.set(entry.id, tombstone);
      continue;
    }
    // Cùng một lượt: bản sửa sau thắng. Chưa sửa bao giờ (hoặc dữ liệu cũ) thì theo bên đổi dữ liệu sau.
    const edited = (entry.updatedAt ?? 0) - (existing.updatedAt ?? 0);
    const chosen = edited > 0 ? entry : edited < 0 ? existing : newest(existing, entry, preferLocal);
    const other = chosen === entry ? existing : entry;
    // Bản trên mây có thể đã bỏ vết từng nước của lượt cũ; chỉ phục hồi nếu vẫn là cùng vết.
    const kept = !chosen.moveTimes && other.moveTimes && sameRecordedTrace(chosen, other) ? { ...chosen, moveTimes: other.moveTimes } : chosen;
    // Tab web cũ không biết `cubeId` nên gửi lên thiếu; chưa ai sửa lượt thì giữ mã khối của bản còn có.
    byId.set(entry.id, !edited && !kept.cubeId && other.cubeId ? { ...kept, cubeId: other.cubeId } : kept);
  }
  return capTimerEntries(Array.from(byId.values()));
}

/** Bộ nhớ máy đầy đã phải bỏ bớt lượt cũ: bản gửi lên vẫn giữ các lượt đó, không thì mây cũng mất theo. */
export function keepTrimmedEntries(local: SolveHistoryEntry[], uploaded: readonly SolveHistoryEntry[]) {
  // Nếu bản gộp không ghi được xuống máy, cùng một ID ở local có thể vẫn còn sống.
  // Dùng quy tắc gộp thông thường, đặc biệt phải để tombstone thắng bản còn sống.
  return mergeTimer(local, [...uploaded], true);
}

function mergeLastLayer(local: CfopCloudState["lastLayer"], remote: CfopCloudState["lastLayer"], preferLocal: boolean) {
  const records = { ...remote.study.records };
  for (const [key, record] of Object.entries(local.study.records)) {
    const existing = records[key];
    records[key] = !existing || record.lastReviewedAt > existing.lastReviewedAt || (record.lastReviewedAt === existing.lastReviewedAt && preferLocal) ? record : existing;
  }
  return {
    study: { records, dailyGoal: preferLocal ? local.study.dailyGoal : remote.study.dailyGoal },
    masteredCaseKeys: Array.from(new Set([...remote.masteredCaseKeys, ...local.masteredCaseKeys])).slice(-1800),
  };
}

function mergeLaneProgress<Study extends { records: Record<string, { lastReviewedAt: number }>; dailyGoal: number }>(
  local: { study: Study; masteredCaseKeys: string[] } | undefined,
  remote: { study: Study; masteredCaseKeys: string[] } | undefined,
  preferLocal: boolean,
  maxMastered = 1800,
): { study: Study; masteredCaseKeys: string[] } | undefined {
  if (!local) return remote;
  if (!remote) return local;
  const records = { ...remote.study.records };
  for (const [key, record] of Object.entries(local.study.records)) {
    const existing = records[key];
    records[key] = !existing || record.lastReviewedAt > existing.lastReviewedAt || (record.lastReviewedAt === existing.lastReviewedAt && preferLocal) ? record : existing;
  }
  const study = { records, dailyGoal: preferLocal ? local.study.dailyGoal : remote.study.dailyGoal } as Study;
  return {
    study,
    masteredCaseKeys: Array.from(new Set([...remote.masteredCaseKeys, ...local.masteredCaseKeys])).slice(-maxMastered),
  };
}

function mergeBldProfile(localRaw: BldProfile, remoteRaw: BldProfile, preferLocal: boolean): BldProfile {
  // Dữ liệu cloud cũ chưa có letterScheme/practiceAttempts: chuẩn hoá trước khi gộp.
  const local = normalizeBldProfile(localRaw);
  const remote = normalizeBldProfile(remoteRaw);
  const preferredAlgorithms = { ...remote.preferredAlgorithms };
  for (const [key, value] of Object.entries(local.preferredAlgorithms)) {
    const existing = preferredAlgorithms[key];
    if (!existing || value.updatedAt > existing.updatedAt || (value.updatedAt === existing.updatedAt && preferLocal)) preferredAlgorithms[key] = value;
  }
  const memoRecords = { ...remote.memoRecords };
  for (const [key, value] of Object.entries(local.memoRecords)) {
    const existing = memoRecords[key];
    if (!existing || value.lastReviewedAt > existing.lastReviewedAt || (value.lastReviewedAt === existing.lastReviewedAt && preferLocal)) memoRecords[key] = value;
  }
  const pairCards = { ...remote.pairCards };
  for (const [key, value] of Object.entries(local.pairCards)) {
    const existing = pairCards[key];
    if (!existing || value.updatedAt > existing.updatedAt || (value.updatedAt === existing.updatedAt && preferLocal)) pairCards[key] = value;
  }
  const drill = new Map(remote.drillAttempts.map((item) => [item.id, item]));
  for (const item of local.drillAttempts) drill.set(item.id, item);
  const practice = new Map(remote.practiceAttempts.map(item => [item.id, item]));
  for (const item of local.practiceAttempts) practice.set(item.id, item);
  const localSchemeNewer = local.letterSchemeUpdatedAt > remote.letterSchemeUpdatedAt || (local.letterSchemeUpdatedAt === remote.letterSchemeUpdatedAt && preferLocal);
  return {
    letterScheme: localSchemeNewer ? local.letterScheme : remote.letterScheme,
    letterSchemeUpdatedAt: Math.max(local.letterSchemeUpdatedAt, remote.letterSchemeUpdatedAt),
    practiceAttempts: Array.from(practice.values()).sort((left, right) => right.createdAt - left.createdAt).slice(0, 400),
    preferredAlgorithms,
    memoRecords,
    pairCards,
    drillAttempts: Array.from(drill.values()).sort((left, right) => right.createdAt - left.createdAt).slice(0, maxDrillAttempts),
    reviewDays: Array.from(new Set([...remote.reviewDays, ...local.reviewDays])).sort().slice(-1600),
    audioEnabled: preferLocal ? local.audioEnabled : remote.audioEnabled,
    dailyGoal: preferLocal ? local.dailyGoal : remote.dailyGoal,
  };
}

/** Bố cục theo trang: phía có capturedAt mới hơn thắng ở trang trùng, trang chỉ có ở một phía vẫn được giữ, bố cục đã lưu tên được hợp lại. */
function mergeLayout(local: Record<string, unknown> | undefined, remote: Record<string, unknown> | undefined, preferLocal: boolean) {
  return preferLocal ? mergeLayoutStores(local, remote) : mergeLayoutStores(remote, local);
}

function mergeAppearance(local: UiStyleRecord | undefined, remote: UiStyleRecord | undefined, preferLocal: boolean): UiStyleRecord {
  const left = parseUiStyleRecord(local);
  const right = parseUiStyleRecord(remote);
  if (left.updatedAt === right.updatedAt) return preferLocal ? left : right;
  return left.updatedAt > right.updatedAt ? left : right;
}

export function mergeCfopCloudStates(local: CfopCloudState, remote: CfopCloudState | null, now = Date.now()): CfopCloudState {
  if (!remote) return { ...local, schemaVersion: 2, capturedAt: now };
  const preferLocal = local.capturedAt >= remote.capturedAt;
  return {
    schema: "cfop-account-cloud-state",
    schemaVersion: 2,
    capturedAt: now,
    timer: mergeTimer(local.timer, remote.timer, preferLocal),
    sessions: mergeSessions(normalizeSessions(local.sessions), normalizeSessions(remote.sessions), preferLocal),
    cubes: mergeCubes(local.cubes, remote.cubes, preferLocal),
    layout: mergeLayout(local.layout, remote.layout, preferLocal),
    appearance: mergeAppearance(local.appearance, remote.appearance, preferLocal),
    wardrobe: mergeWardrobes(local.wardrobe, remote.wardrobe, preferLocal),
    lastLayer: mergeLastLayer(local.lastLayer, remote.lastLayer, preferLocal),
    bldProfile: mergeBldProfile(local.bldProfile, remote.bldProfile, preferLocal),
    bldLearningPath: {
      orientationDone: local.bldLearningPath.orientationDone || remote.bldLearningPath.orientationDone,
      formulaDone: local.bldLearningPath.formulaDone || remote.bldLearningPath.formulaDone,
      memoDone: local.bldLearningPath.memoDone || remote.bldLearningPath.memoDone,
      sightedDone: local.bldLearningPath.sightedDone || remote.bldLearningPath.sightedDone,
      selfCheckDone: local.bldLearningPath.selfCheckDone || remote.bldLearningPath.selfCheckDone,
      reviewDone: local.bldLearningPath.reviewDone || remote.bldLearningPath.reviewDone,
      lastStage: Math.max(local.bldLearningPath.lastStage, remote.bldLearningPath.lastStage),
    },
    customAlgorithms: mergeCustomAlgorithms(normalizeCustomAlgorithms(local.customAlgorithms), normalizeCustomAlgorithms(remote.customAlgorithms), preferLocal),
    cfop: mergeLaneProgress(local.cfop, remote.cfop, preferLocal),
    bldStudy: mergeLaneProgress(local.bldStudy, remote.bldStudy, preferLocal, 6000),
    twoByTwo: mergeLaneProgress(local.twoByTwo, remote.twoByTwo, preferLocal),
    pyraminx: mergeLaneProgress(local.pyraminx, remote.pyraminx, preferLocal),
    skewb: mergeLaneProgress(local.skewb, remote.skewb, preferLocal),
    roux: mergeLaneProgress(local.roux, remote.roux, preferLocal),
    sq1: mergeLaneProgress(local.sq1, remote.sq1, preferLocal),
    parity: mergeLaneProgress(local.parity, remote.parity, preferLocal),
    l2e: mergeLaneProgress(local.l2e, remote.l2e, preferLocal),
    l3t: mergeLaneProgress(local.l3t, remote.l3t, preferLocal),
    l3t2: mergeLaneProgress(local.l3t2, remote.l3t2, preferLocal),
  };
}

export function applyCfopCloudState(state: CfopCloudState) {
  importSolveHistory(state.timer);
  if (state.sessions) writeSessions(normalizeSessions(state.sessions));
  if (state.cubes) writeCubes(normalizeCubes(state.cubes));
  if (state.layout) writeLayoutStore(state.layout);
  if (state.appearance) {
    const appearance = parseUiStyleRecord(state.appearance);
    if (appearance.updatedAt > readUiStyleRecord().updatedAt) {
      saveUiStyleRecord(appearance);
      applyUiStyle(appearance.style);
    }
  }
  if (state.wardrobe) writeWardrobe(mergeWardrobes(readWardrobe(), parseWardrobe(state.wardrobe), false));
  writeLastLayerStudy(state.lastLayer.study);
  writeMasteredCaseKeys(new Set(state.lastLayer.masteredCaseKeys));
  writeBldProfile(state.bldProfile);
  writeBldLearningPath(state.bldLearningPath);
  if (state.customAlgorithms) writeCustomAlgorithms(normalizeCustomAlgorithms(state.customAlgorithms));
  if (state.cfop) {
    writeCfopStudy(state.cfop.study);
    writeMasteredCfopCaseKeys(new Set(state.cfop.masteredCaseKeys));
  }
  if (state.bldStudy) {
    writeBldStudy(state.bldStudy.study);
    writeMasteredBldCaseKeys(new Set(state.bldStudy.masteredCaseKeys));
  }
  if (state.twoByTwo) {
    writeTwoByTwoStudy(state.twoByTwo.study);
    writeMasteredTwoByTwoCaseKeys(new Set(state.twoByTwo.masteredCaseKeys));
  }
  if (state.pyraminx) {
    writePyraminxStudy(state.pyraminx.study);
    writeMasteredPyraminxCaseKeys(new Set(state.pyraminx.masteredCaseKeys));
  }
  if (state.skewb) {
    writeSkewbStudy(state.skewb.study);
    writeMasteredSkewbCaseKeys(new Set(state.skewb.masteredCaseKeys));
  }
  if (state.roux) {
    writeRouxStudy(state.roux.study);
    writeMasteredRouxCaseKeys(new Set(state.roux.masteredCaseKeys));
  }
  if (state.sq1) {
    writeSquareOneStudy(state.sq1.study);
    writeMasteredSquareOneCaseKeys(new Set(state.sq1.masteredCaseKeys));
  }
  if (state.parity) {
    writeFourByFourParityStudy(state.parity.study);
    writeMasteredFourByFourParityCaseKeys(new Set(state.parity.masteredCaseKeys));
  }
  if (state.l2e) {
    writeFiveByFiveL2EStudy(state.l2e.study);
    writeMasteredFiveByFiveL2ECaseKeys(new Set(state.l2e.masteredCaseKeys));
  }
  if (state.l3t) {
    writeFtoL3tStudy(state.l3t.study);
    writeMasteredFtoL3tCaseKeys(new Set(state.l3t.masteredCaseKeys));
  }
  if (state.l3t2) {
    writeFto2LookL3tStudy(state.l3t2.study);
    writeMasteredFto2LookL3tCaseKeys(new Set(state.l3t2.masteredCaseKeys));
  }
  window.dispatchEvent(new Event(CFOP_CLOUD_APPLIED_EVENT));
}
