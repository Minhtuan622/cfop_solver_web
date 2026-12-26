import { and, asc, count, desc, eq, inArray, notInArray } from "drizzle-orm";
import { cfopGroupCompCompetitors, cfopGroupCompResults, cfopGroupComps } from "../../drizzle/schema";
import {
  COMP_FORMATS,
  COMP_PENALTIES,
  isCompEventId,
  type CompAttempt,
  type CompAttempts,
  type CompEvent,
} from "../../shared/groupComp";
import { requireDb } from "./core";

function parseJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function toEvents(value: string): CompEvent[] {
  const parsed = parseJson(value);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((item): item is CompEvent =>
    Boolean(item) && isCompEventId(item.eventId) && (COMP_FORMATS as readonly unknown[]).includes(item.format));
}

function toAttempts(value: string): CompAttempts {
  const parsed = parseJson(value);
  if (!Array.isArray(parsed)) return [];
  return parsed.map(item =>
    item && typeof item.ms === "number" && (COMP_PENALTIES as readonly unknown[]).includes(item.penalty)
      ? (item as CompAttempt)
      : null);
}

export async function listGroupComps(groupId: number) {
  const db = await requireDb();
  const comps = await db.select().from(cfopGroupComps)
    .where(eq(cfopGroupComps.groupId, groupId))
    .orderBy(desc(cfopGroupComps.heldOn), desc(cfopGroupComps.id));
  if (!comps.length) return [];
  const counts = await db.select({ compId: cfopGroupCompCompetitors.compId, n: count() }).from(cfopGroupCompCompetitors)
    .where(inArray(cfopGroupCompCompetitors.compId, comps.map(comp => comp.id)))
    .groupBy(cfopGroupCompCompetitors.compId);
  const byComp = new Map(counts.map(row => [row.compId, Number(row.n)]));
  return comps.map(comp => ({
    id: comp.id,
    name: comp.name,
    heldOn: comp.heldOn,
    events: toEvents(comp.events),
    competitorCount: byComp.get(comp.id) ?? 0,
  }));
}

export async function countGroupComps(groupId: number) {
  const db = await requireDb();
  const [row] = await db.select({ n: count() }).from(cfopGroupComps).where(eq(cfopGroupComps.groupId, groupId));
  return Number(row?.n ?? 0);
}

export async function findGroupComp(compId: number) {
  const db = await requireDb();
  const [row] = await db.select().from(cfopGroupComps).where(eq(cfopGroupComps.id, compId)).limit(1);
  return row ? { id: row.id, groupId: row.groupId, name: row.name, heldOn: row.heldOn, events: toEvents(row.events) } : null;
}

export async function insertGroupComp(values: { groupId: number; name: string; heldOn: string; events: CompEvent[] }) {
  const db = await requireDb();
  const [result] = await db.insert(cfopGroupComps).values({ ...values, events: JSON.stringify(values.events) });
  return Number(result.insertId);
}

/** Sửa giải; nội dung nào bị bỏ thì thời gian đã nhập của nội dung đó cũng bỏ. */
export async function updateGroupComp(compId: number, values: { name: string; heldOn: string; events: CompEvent[] }) {
  const db = await requireDb();
  const kept = values.events.map(event => event.eventId);
  await db.transaction(async tx => {
    await tx.update(cfopGroupComps).set({ name: values.name, heldOn: values.heldOn, events: JSON.stringify(values.events) })
      .where(eq(cfopGroupComps.id, compId));
    await tx.delete(cfopGroupCompResults)
      .where(and(eq(cfopGroupCompResults.compId, compId), notInArray(cfopGroupCompResults.eventId, kept)));
  });
}

export async function deleteGroupComp(compId: number) {
  const db = await requireDb();
  await db.delete(cfopGroupComps).where(eq(cfopGroupComps.id, compId));
}

export async function listCompCompetitors(compId: number) {
  const db = await requireDb();
  return db.select({ id: cfopGroupCompCompetitors.id, name: cfopGroupCompCompetitors.name }).from(cfopGroupCompCompetitors)
    .where(eq(cfopGroupCompCompetitors.compId, compId))
    .orderBy(asc(cfopGroupCompCompetitors.id));
}

export async function findCompCompetitor(competitorId: number) {
  const db = await requireDb();
  const [row] = await db.select().from(cfopGroupCompCompetitors).where(eq(cfopGroupCompCompetitors.id, competitorId)).limit(1);
  return row ?? null;
}

export async function insertCompCompetitors(compId: number, names: string[]) {
  if (!names.length) return;
  const db = await requireDb();
  await db.insert(cfopGroupCompCompetitors).values(names.map(name => ({ compId, name })));
}

export async function renameCompCompetitor(competitorId: number, name: string) {
  const db = await requireDb();
  await db.update(cfopGroupCompCompetitors).set({ name }).where(eq(cfopGroupCompCompetitors.id, competitorId));
}

export async function deleteCompCompetitor(competitorId: number) {
  const db = await requireDb();
  await db.delete(cfopGroupCompCompetitors).where(eq(cfopGroupCompCompetitors.id, competitorId));
}

export async function listCompResults(compId: number) {
  const db = await requireDb();
  const rows = await db.select().from(cfopGroupCompResults).where(eq(cfopGroupCompResults.compId, compId));
  return rows.map(row => ({ competitorId: row.competitorId, eventId: row.eventId, attempts: toAttempts(row.attempts) }));
}

/** Ghi các lượt của một người ở một nội dung; không còn lượt nào thì xoá dòng. */
export async function saveCompResult(values: { compId: number; competitorId: number; eventId: string; attempts: CompAttempts }) {
  const db = await requireDb();
  if (values.attempts.every(attempt => attempt === null)) {
    await db.delete(cfopGroupCompResults)
      .where(and(eq(cfopGroupCompResults.competitorId, values.competitorId), eq(cfopGroupCompResults.eventId, values.eventId)));
    return;
  }
  const attempts = JSON.stringify(values.attempts);
  await db.insert(cfopGroupCompResults).values({ ...values, attempts }).onDuplicateKeyUpdate({ set: { attempts } });
}
