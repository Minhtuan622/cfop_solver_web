import { readStoredJson, writeStoredValue } from "@/lib/browserStorage";
import { notifyCfopCloudStateChanged } from "@/lib/cloudSyncSignal";
import { MAX_ALGORITHM_LENGTH } from "./cfopAlgorithmCheck";

/** `algorithm` rỗng là dấu xoá ("về công thức mặc định"), giữ lại để lần đồng bộ sau xoá được ở máy kia. */
export type CfopCustomAlgorithm = { algorithm: string; updatedAt: number };
export type CfopCustomAlgorithms = Record<string, CfopCustomAlgorithm>;

export const CUSTOM_ALGORITHMS_STORE = "cfop-custom-algorithms-v1";
const STORE = CUSTOM_ALGORITHMS_STORE;
export const MAX_CUSTOM_ALGORITHMS = 2000;

const cleanId = (value: string) => value.slice(0, 64);

export function normalizeCustomAlgorithms(raw: unknown): CfopCustomAlgorithms {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: CfopCustomAlgorithms = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!id || !value || typeof value !== "object") continue;
    const { algorithm, updatedAt } = value as { algorithm?: unknown; updatedAt?: unknown };
    if (typeof algorithm !== "string" || typeof updatedAt !== "number" || !Number.isFinite(updatedAt) || updatedAt < 0) continue;
    result[cleanId(id)] = { algorithm: algorithm.trim().slice(0, MAX_ALGORITHM_LENGTH), updatedAt: Math.round(updatedAt) };
    if (Object.keys(result).length >= MAX_CUSTOM_ALGORITHMS) break;
  }
  return result;
}

export function readCustomAlgorithms(): CfopCustomAlgorithms {
  return normalizeCustomAlgorithms(readStoredJson<unknown>(STORE, {}));
}

export function writeCustomAlgorithms(map: CfopCustomAlgorithms) {
  writeStoredValue(STORE, JSON.stringify(normalizeCustomAlgorithms(map)));
  notifyCfopCloudStateChanged();
}

/** Lưu công thức riêng cho một case; chuỗi rỗng nghĩa là về mặc định. */
export function setCustomAlgorithm(map: CfopCustomAlgorithms, caseId: string, algorithm: string, now = Date.now()): CfopCustomAlgorithms {
  return { ...map, [caseId]: { algorithm: algorithm.trim(), updatedAt: now } };
}

/** Công thức đang dùng cho case: công thức riêng nếu có, không thì mặc định. */
export function effectiveAlgorithm(map: CfopCustomAlgorithms, caseId: string, fallback: string): string {
  const custom = map[caseId]?.algorithm;
  return custom ? custom : fallback;
}

export function activeCustomIds(map: CfopCustomAlgorithms): string[] {
  return Object.entries(map).filter(([, value]) => value.algorithm).map(([id]) => id);
}

/** Gộp theo từng case: bản có updatedAt mới hơn thắng, bằng nhau thì theo phía được ưu tiên. */
export function mergeCustomAlgorithms(local: CfopCustomAlgorithms | undefined, remote: CfopCustomAlgorithms | undefined, preferLocal: boolean): CfopCustomAlgorithms | undefined {
  if (!local) return remote;
  if (!remote) return local;
  const merged: CfopCustomAlgorithms = { ...remote };
  for (const [id, value] of Object.entries(local)) {
    const existing = merged[id];
    if (!existing || value.updatedAt > existing.updatedAt || (value.updatedAt === existing.updatedAt && preferLocal)) merged[id] = value;
  }
  return normalizeCustomAlgorithms(merged);
}
