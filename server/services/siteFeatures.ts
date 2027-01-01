import { TRPCError } from "@trpc/server";
import { SITE_FEATURES, type SiteFeature } from "../../shared/siteFeatures";
import { listSiteFeatureRows, saveSiteFeature } from "../db/siteFeatures";

/** Giữ trong bộ nhớ để mỗi lượt gọi không phải hỏi MySQL; đổi công tắc thì bỏ ngay. */
export const SITE_FEATURES_TTL_MS = 30_000;

export const FEATURE_OFF_MESSAGE = "Tính năng này đang được tạm tắt.";
export const SIGNUP_CLOSED_MESSAGE = "Web đang tạm ngừng nhận tài khoản mới.";

let cache: { at: number; off: ReadonlySet<SiteFeature> } | null = null;
let generation = 0;

const isFeature = (value: string): value is SiteFeature => (SITE_FEATURES as readonly string[]).includes(value);

export async function disabledFeatures(now = Date.now()): Promise<ReadonlySet<SiteFeature>> {
  if (cache && now - cache.at < SITE_FEATURES_TTL_MS) return cache.off;
  const startedAt = generation;
  let off = cache?.off ?? new Set<SiteFeature>();
  try {
    const rows = await listSiteFeatureRows();
    off = new Set(rows.flatMap(row => (!row.enabled && isFeature(row.feature) ? [row.feature] : [])));
  } catch {
    // Chưa đọc được cơ sở dữ liệu thì giữ trạng thái gần nhất, không tự tắt thứ gì.
  }
  // Công tắc vừa đổi trong lúc đang đọc thì kết quả này đã cũ, đừng giữ lại.
  if (startedAt === generation) cache = { at: now, off };
  return off;
}

export async function isFeatureEnabled(feature: SiteFeature) {
  return !(await disabledFeatures()).has(feature);
}

export async function assertFeatureEnabled(feature: SiteFeature) {
  if (await isFeatureEnabled(feature)) return;
  throw new TRPCError({ code: "FORBIDDEN", message: feature === "signup" ? SIGNUP_CLOSED_MESSAGE : FEATURE_OFF_MESSAGE });
}

export function clearSiteFeatureCache() {
  generation += 1;
  cache = null;
}

export async function setSiteFeature(feature: SiteFeature, enabled: boolean, accountId: number) {
  await saveSiteFeature(feature, enabled, accountId, Date.now());
  clearSiteFeatureCache();
}
