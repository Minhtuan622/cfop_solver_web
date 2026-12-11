import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { cfopAlgorithmAdoptions, cfopAlgorithmSubmissions } from "../../drizzle/schema";
import { requireDb } from "./core";

export type AlgorithmSubmissionInput = { caseId: string; algorithm: string; algorithmKey: string; accountId: number };

export async function insertAlgorithmSubmission(input: AlgorithmSubmissionInput) {
  const db = await requireDb();
  const [result] = await db.insert(cfopAlgorithmSubmissions).values(input);
  return Number(result.insertId);
}

export async function findAlgorithmSubmission(caseId: string, algorithmKey: string) {
  const db = await requireDb();
  const [row] = await db
    .select()
    .from(cfopAlgorithmSubmissions)
    .where(and(eq(cfopAlgorithmSubmissions.caseId, caseId), eq(cfopAlgorithmSubmissions.algorithmKey, algorithmKey)))
    .limit(1);
  return row ?? null;
}

export async function findAlgorithmSubmissionById(id: number) {
  const db = await requireDb();
  const [row] = await db.select().from(cfopAlgorithmSubmissions).where(eq(cfopAlgorithmSubmissions.id, id)).limit(1);
  return row ?? null;
}

export async function countAccountAlgorithmSubmissionsSince(accountId: number, since: Date) {
  const db = await requireDb();
  const [row] = await db
    .select({ total: count() })
    .from(cfopAlgorithmSubmissions)
    .where(and(eq(cfopAlgorithmSubmissions.accountId, accountId), gte(cfopAlgorithmSubmissions.createdAt, since)));
  return row?.total ?? 0;
}

/** Công thức cộng đồng đã được nhận của một case, kèm số người đang chọn làm công thức riêng. */
export async function listApprovedAlgorithmSubmissions(caseId: string, limit = 30) {
  const db = await requireDb();
  const adopters = sql<number>`count(${cfopAlgorithmAdoptions.id})`;
  return db
    .select({
      id: cfopAlgorithmSubmissions.id,
      algorithm: cfopAlgorithmSubmissions.algorithm,
      adopters,
      createdAt: cfopAlgorithmSubmissions.createdAt,
    })
    .from(cfopAlgorithmSubmissions)
    .leftJoin(cfopAlgorithmAdoptions, eq(cfopAlgorithmAdoptions.submissionId, cfopAlgorithmSubmissions.id))
    .where(and(eq(cfopAlgorithmSubmissions.caseId, caseId), eq(cfopAlgorithmSubmissions.status, "approved")))
    .groupBy(cfopAlgorithmSubmissions.id)
    .orderBy(desc(adopters), desc(cfopAlgorithmSubmissions.createdAt))
    .limit(limit);
}

/** Mỗi tài khoản chỉ chọn một công thức cho mỗi case; chọn lại thì thay. */
export async function setAlgorithmAdoption(accountId: number, caseId: string, submissionId: number) {
  const db = await requireDb();
  await db
    .insert(cfopAlgorithmAdoptions)
    .values({ accountId, caseId, submissionId })
    .onDuplicateKeyUpdate({ set: { submissionId } });
}

export async function clearAlgorithmAdoption(accountId: number, caseId: string) {
  const db = await requireDb();
  await db
    .delete(cfopAlgorithmAdoptions)
    .where(and(eq(cfopAlgorithmAdoptions.accountId, accountId), eq(cfopAlgorithmAdoptions.caseId, caseId)));
}
