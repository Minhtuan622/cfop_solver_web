import { gradeBldCase, readBldStudy, writeBldStudy } from "@/features/bld/lib/bldStudy";
import type { CfopStudyState } from "@/features/cfop/lib/cfopStudy";
import type { LastLayerCatalogCase } from "@/lib/solverRuntime";

export const cfopRecord = (id: string, at: number): CfopStudyState["records"][string] => ({
  key: `oll:${id}`, family: "oll", group: "oll", id, attempts: 1, lapses: 0, averageMs: 1000, lastMs: 1000,
  intervalDays: 1, dueAt: at + 1, lastReviewedAt: at, lastGrade: "good",
});

export const bldStudyStoreForTest = {
  write() {
    const item = { family: "edge", group: "g", id: "AB" } as unknown as LastLayerCatalogCase;
    writeBldStudy({ records: { "edge:AB": gradeBldCase(item, undefined, 1000, "good", 100) }, dailyGoal: 10 });
  },
  count: () => Object.keys(readBldStudy().records).length,
};
