import type { LastLayerCatalogCase } from "@/lib/solverRuntime";
import {
  cfopCaseKey,
  gradeCfopCase,
  readCfopStudy,
  readMasteredCfopCaseKeys,
  writeCfopStudy,
  writeMasteredCfopCaseKeys,
} from "./cfopStudy";

export type WeakCaseRef = { family: "oll" | "pll"; id: string; ms: number };

const asCatalogCase = (ref: WeakCaseRef) => ({ family: ref.family, group: ref.family, id: ref.id }) as LastLayerCatalogCase;

/** Case đã nằm trong hàng đợi ôn: đang đến hạn vì lần chấm gần nhất là "again" và chưa được đánh dấu đã thuộc. */
export function weakCaseQueued(refs: readonly Pick<WeakCaseRef, "family" | "id">[], now = Date.now()) {
  const study = readCfopStudy();
  const mastered = readMasteredCfopCaseKeys();
  return new Set(
    refs
      .filter(ref => {
        const key = cfopCaseKey(ref);
        const record = study.records[key];
        return Boolean(record) && record.lastGrade === "again" && record.dueAt <= now && !mastered.has(key);
      })
      .map(ref => cfopCaseKey(ref))
  );
}

/**
 * Đẩy các case yếu vào lịch ôn: ghi một lần chấm "again" với thời gian đo được từ lượt giải thật
 * (đến hạn ngay, tính thêm một lần lapse) và bỏ dấu "đã thuộc" nếu có.
 * Case đã nằm trong hàng đợi thì bỏ qua để bấm lặp lại không cộng dồn lapse. Trả về số case mới thêm.
 */
export function queueWeakCasesForReview(refs: readonly WeakCaseRef[], now = Date.now()) {
  const already = weakCaseQueued(refs, now);
  const fresh = refs.filter(ref => !already.has(cfopCaseKey(ref)));
  if (!fresh.length) return 0;
  const study = readCfopStudy();
  const mastered = readMasteredCfopCaseKeys();
  for (const ref of fresh) {
    const key = cfopCaseKey(ref);
    study.records[key] = gradeCfopCase(asCatalogCase(ref), study.records[key], ref.ms, "again", now);
    mastered.delete(key);
  }
  writeCfopStudy(study);
  writeMasteredCfopCaseKeys(mastered);
  return fresh.length;
}
