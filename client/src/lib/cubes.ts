/**
 * Sổ khối: các con khối người dùng đang chơi, kèm những lần bôi trơn và chỉnh lực.
 * Lượt giải nhớ khối đã dùng qua `cubeId`; lượt cũ không có thì vẫn đọc bình thường. Đồng bộ theo tài khoản.
 */
import { z } from "zod";
import { readStoredJson, readStoredValue, writeStoredValue } from "./browserStorage";
import { notifyCfopCloudStateChanged } from "./cloudSyncSignal";
import { isTimerEventId, type TimerEventId } from "./timerEvents";

export const CUBES_KEY = "cfop-cubes-v1";
/** Khối đang dùng nhớ riêng cho từng loại, trên máy này. */
export const ACTIVE_CUBE_PREFIX = "cfop-active-cube-";
export const MAX_CUBES = 40;
export const MAX_CUBE_NAME = 40;
export const MAX_CUBE_LOGS = 60;
export const MAX_CUBE_LOG_NOTE = 120;

export const CUBE_PUZZLES = ["222", "333", "444", "555", "666", "777", "pyram", "skewb", "minx", "fto", "sq1", "clock"] as const satisfies readonly TimerEventId[];
export type CubePuzzle = (typeof CUBE_PUZZLES)[number];

export type CubeLogKind = "lube" | "tension";
export type CubeLog = {
  id: string;
  kind: CubeLogKind;
  /** "YYYY-MM-DD" theo giờ máy. */
  day: string;
  note: string;
  deletedAt?: number;
};
export type Cube = {
  id: string;
  name: string;
  puzzle: CubePuzzle;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
  logs: CubeLog[];
};

/** Khối dùng cho một nội dung. MBLD giải nhiều khối một lượt, FMC không bấm giờ: hai loại này không gắn khối. */
export function cubePuzzleOf(eventId: TimerEventId): CubePuzzle | null {
  if (eventId === "333mbf" || eventId === "333fm") return null;
  const base = eventId.startsWith("333") ? "333" : eventId === "444bf" ? "444" : eventId === "555bf" ? "555" : eventId;
  return (CUBE_PUZZLES as readonly string[]).includes(base) ? (base as CubePuzzle) : null;
}

const time = () => z.number().finite().min(0);

const logSchema = z.object({
  id: z.string().min(1).max(64),
  kind: z.enum(["lube", "tension"]),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().transform(value => value.slice(0, MAX_CUBE_LOG_NOTE)).catch(""),
  deletedAt: time().optional().catch(undefined),
});

const cubeSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().transform(value => value.trim().slice(0, MAX_CUBE_NAME)).pipe(z.string().min(1)),
  puzzle: z.custom<CubePuzzle>(value => isTimerEventId(value) && (CUBE_PUZZLES as readonly string[]).includes(value)),
  createdAt: time().catch(0),
  updatedAt: time().catch(0),
  deletedAt: time().optional().catch(undefined),
  logs: z.array(z.unknown()).catch(() => []),
});

/** Ngày mới đứng trước; vết đã xoá giữ riêng để lần gộp sau không hồi sinh lần ghi đó. */
function capLogs(logs: readonly CubeLog[]) {
  const newest = (left: CubeLog, right: CubeLog) => right.day.localeCompare(left.day) || right.id.localeCompare(left.id);
  const live = logs.filter(log => !log.deletedAt).sort(newest).slice(0, MAX_CUBE_LOGS);
  const removed = logs.filter(log => log.deletedAt).sort((left, right) => (right.deletedAt ?? 0) - (left.deletedAt ?? 0)).slice(0, MAX_CUBE_LOGS);
  return [...live, ...removed];
}

function capCubes(cubes: readonly Cube[]) {
  const sorted = [...cubes].sort((left, right) => left.createdAt - right.createdAt || left.id.localeCompare(right.id));
  const live = sorted.filter(cube => !cube.deletedAt).slice(0, MAX_CUBES);
  const removed = sorted.filter(cube => cube.deletedAt).slice(-MAX_CUBES);
  return [...live, ...removed];
}

export function normalizeCubes(raw: unknown): Cube[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cubes: Cube[] = [];
  for (const item of raw) {
    const parsed = cubeSchema.safeParse(item);
    if (!parsed.success || seen.has(parsed.data.id)) continue;
    seen.add(parsed.data.id);
    const logs = parsed.data.logs.flatMap(log => {
      const result = logSchema.safeParse(log);
      return result.success ? [result.data as CubeLog] : [];
    });
    cubes.push({ ...parsed.data, logs: capLogs(logs) });
  }
  return capCubes(cubes);
}

/** Mọi khối đang lưu, gồm cả khối đã xoá (vết để đồng bộ giữa các thiết bị). */
export const readStoredCubes = () => normalizeCubes(readStoredJson<unknown>(CUBES_KEY, []));
export const readCubes = () => readStoredCubes().filter(cube => !cube.deletedAt);
export const writeCubes = (cubes: readonly Cube[]) => writeStoredValue(CUBES_KEY, JSON.stringify(capCubes(cubes)));
export const liveLogs = (cube: Cube) => cube.logs.filter(log => !log.deletedAt);
export const lastLogDay = (cube: Cube, kind: CubeLogKind) => liveLogs(cube).find(log => log.kind === kind)?.day ?? null;

/** Người dùng vừa đổi sổ khối: lưu rồi báo đồng bộ. Trả về các khối còn lại. */
function save(cubes: readonly Cube[]) {
  writeCubes(cubes);
  notifyCfopCloudStateChanged();
  return readCubes();
}

function change(id: string, patch: (cube: Cube) => Cube) {
  return save(readStoredCubes().map(cube => (cube.id === id && !cube.deletedAt ? patch(cube) : cube)));
}

/** Mã ngắn vì mỗi lượt giải mang theo một mã này khi đồng bộ. */
const shortId = () => crypto.randomUUID().slice(0, 8);

export function readActiveCubeId(puzzle: CubePuzzle, cubes: readonly Cube[]): string {
  const stored = readStoredValue(`${ACTIVE_CUBE_PREFIX}${puzzle}`);
  return stored && cubes.some(cube => cube.id === stored && cube.puzzle === puzzle && !cube.deletedAt) ? stored : "";
}

export const writeActiveCubeId = (puzzle: CubePuzzle, id: string) => writeStoredValue(`${ACTIVE_CUBE_PREFIX}${puzzle}`, id);

/** Thêm khối mới. Loại đó chưa chọn khối nào thì dùng luôn khối vừa thêm. */
export function createCube(name: string, puzzle: CubePuzzle, now = Date.now()): Cube | null {
  const trimmed = name.trim().slice(0, MAX_CUBE_NAME);
  const stored = readStoredCubes();
  const live = stored.filter(cube => !cube.deletedAt);
  if (!trimmed || live.length >= MAX_CUBES) return null;
  const cube: Cube = { id: shortId(), name: trimmed, puzzle, createdAt: now, updatedAt: now, logs: [] };
  const idle = !readActiveCubeId(puzzle, live);
  save([...stored, cube]);
  if (idle) writeActiveCubeId(puzzle, cube.id);
  return cube;
}

export function renameCube(id: string, name: string, now = Date.now()) {
  const trimmed = name.trim().slice(0, MAX_CUBE_NAME);
  if (!trimmed) return readCubes();
  return change(id, cube => ({ ...cube, name: trimmed, updatedAt: now }));
}

/** Xoá khối (giữ vết). Lượt giải giữ nguyên, chỉ không còn tính cho khối nào. */
export function removeCube(id: string, now = Date.now()) {
  return change(id, cube => ({ ...cube, deletedAt: now, updatedAt: now }));
}

export function addCubeLog(cubeId: string, input: { kind: CubeLogKind; day: string; note?: string }) {
  const parsed = logSchema.safeParse({ id: shortId(), kind: input.kind, day: input.day, note: (input.note ?? "").trim() });
  if (!parsed.success) return readCubes();
  return change(cubeId, cube => ({ ...cube, logs: capLogs([parsed.data as CubeLog, ...cube.logs]) }));
}

export function removeCubeLog(cubeId: string, logId: string, now = Date.now()) {
  return change(cubeId, cube => ({ ...cube, logs: cube.logs.map(log => (log.id === logId ? { ...log, deletedAt: now } : log)) }));
}

/** Đưa lại các khối có trong file sao lưu mà máy này không còn; khối đang có thì giữ nguyên. */
export function restoreCubes(raw: unknown) {
  const local = readStoredCubes();
  const added = normalizeCubes(raw).filter(cube => !cube.deletedAt && !local.some(item => item.id === cube.id && !item.deletedAt));
  if (added.length) save([...local.filter(item => !added.some(cube => cube.id === item.id)), ...added]);
}

/**
 * Gộp sổ khối giữa hai thiết bị. Khối theo mã: xoá thì thắng, tên lấy bản sửa sau.
 * Các lần ghi bảo dưỡng hợp cả hai bên, để hai máy cùng ghi thì không mất lần nào.
 */
export function mergeCubes(local: unknown, remote: unknown, preferLocal: boolean): Cube[] {
  const byId = new Map<string, Cube>(normalizeCubes(remote).map(cube => [cube.id, cube]));
  for (const cube of normalizeCubes(local)) {
    const existing = byId.get(cube.id);
    if (!existing) {
      byId.set(cube.id, cube);
      continue;
    }
    const edited = cube.updatedAt - existing.updatedAt;
    const chosen = edited > 0 || (edited === 0 && preferLocal) ? cube : existing;
    const logs = new Map(existing.logs.map(log => [log.id, log]));
    for (const log of cube.logs) if (!logs.get(log.id)?.deletedAt) logs.set(log.id, log);
    const deletedAt = cube.deletedAt ?? existing.deletedAt;
    byId.set(cube.id, { ...chosen, ...(deletedAt ? { deletedAt } : {}), logs: capLogs(Array.from(logs.values())) });
  }
  return capCubes(Array.from(byId.values()));
}
