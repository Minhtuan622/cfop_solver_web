import { createHash } from "node:crypto";
import { algorithmKey, checkCfopAlgorithm, type AlgorithmFailure } from "../../client/src/features/cfop/lib/cfopAlgorithmCheck";
import { CFOP_CASES } from "../../client/src/features/cfop/lib/cfopCatalogData";

export const SUBMISSIONS_PER_DAY = 10;
export const SUBMISSION_WINDOW_MS = 24 * 60 * 60 * 1000;

const casesById = new Map(CFOP_CASES.map(row => [row.id, row]));

export type SubmissionCheck =
  | { ok: true; algorithm: string; key: string; isDefault: boolean }
  | { ok: false; reason: AlgorithmFailure | "caseMissing" };

export const hashAlgorithmKey = (key: string) => createHash("sha256").update(key).digest("hex");

/** Server kiểm bằng đúng logic ở client: công thức phải đạt mục tiêu của nhóm case (cho lệch AUF). */
export function checkSubmission(caseId: string, text: string): SubmissionCheck {
  const row = casesById.get(caseId);
  if (!row) return { ok: false, reason: "caseMissing" };
  const checked = checkCfopAlgorithm(row.algorithm, text, row.family);
  if (!checked.ok) return { ok: false, reason: checked.reason };
  const key = hashAlgorithmKey(algorithmKey(checked.algorithm));
  return { ok: true, algorithm: checked.algorithm, key, isDefault: key === hashAlgorithmKey(algorithmKey(row.algorithm)) };
}
