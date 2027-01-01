import { cfopSiteFeatures } from "../../drizzle/schema";
import { requireDb } from "./core";

export async function listSiteFeatureRows() {
  const db = await requireDb();
  return db.select().from(cfopSiteFeatures);
}

export async function saveSiteFeature(feature: string, enabled: boolean, accountId: number, now: number) {
  const db = await requireDb();
  const set = { enabled, updatedAt: now, updatedBy: accountId };
  await db.insert(cfopSiteFeatures).values({ feature, ...set }).onDuplicateKeyUpdate({ set });
}
