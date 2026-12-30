import { and, asc, count, desc, eq, inArray, notInArray } from "drizzle-orm";
import { cfopGroupCompCompetitors, cfopGroupCompResults, cfopGroupComps } from "../../drizzle/schema";
import {
  COMP_FORMATS,
  COMP_PENALTIES,
  attemptCount,
  isCompEventId,
  mergeAttempts,
  newCompetitorNames,
  type CompAttempt,
  type CompAttempts,
  type CompEvent,
  type CompFormat,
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

/**
 * Thêm người thi, bỏ qua tên đã có. Khoá dòng giải để hai lần thêm cùng lúc không vượt `max`
 * và không sinh tên trùng. Vượt giới hạn thì không thêm ai và trả null.
 */
export async function addCompCompetitors(compId: number, names: string[], max: number): Promise<number | null> {
  const db = await requireDb();
  return db.transaction(async tx => {
    await tx.select({ id: cfopGroupComps.id }).from(cfopGroupComps).where(eq(cfopGroupComps.id, compId)).for("update");
    const existing = await tx.select({ name: cfopGroupCompCompetitors.name }).from(cfopGroupCompCompetitors)
      .where(eq(cfopGroupCompCompetitors.compId, compId));
    const fresh = newCompetitorNames(existing.map(row => row.name), names);
    if (existing.length + fresh.length > max) return null;
    if (fresh.length) await tx.insert(cfopGroupCompCompetitors).values(fresh.map(name => ({ compId, name })));
    return fresh.length;
  });
}

/** Serialize name changes with addCompCompetitors on the same competition row. */
export async function renameCompCompetitor(competitorId: number, name: string): Promise<"ok" | "taken" | "gone"> {
  const db = await requireDb();
  const [target] = await db.select({ compId: cfopGroupCompCompetitors.compId }).from(cfopGroupCompCompetitors)
    .where(eq(cfopGroupCompCompetitors.id, competitorId)).limit(1);
  if (!target) return "gone";
  return db.transaction(async tx => {
    const [comp] = await tx.select({ id: cfopGroupComps.id }).from(cfopGroupComps)
      .where(eq(cfopGroupComps.id, target.compId)).for("update");
    if (!comp) return "gone";
    const existing = await tx.select({ id: cfopGroupCompCompetitors.id, name: cfopGroupCompCompetitors.name })
      .from(cfopGroupCompCompetitors).where(eq(cfopGroupCompCompetitors.compId, target.compId)).for("update");
    if (!existing.some(row => row.id === competitorId)) return "gone";
    const others = existing.filter(row => row.id !== competitorId).map(row => row.name);
    if (!newCompetitorNames(others, [name]).length) return "taken";
    await tx.update(cfopGroupCompCompetitors).set({ name })
      .where(and(eq(cfopGroupCompCompetitors.id, competitorId), eq(cfopGroupCompCompetitors.compId, target.compId)));
    return "ok";
  });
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

/**
 * Ghi các lượt của một người ở một nội dung, gộp theo từng ô với bản đang lưu (xem `mergeAttempts`);
 * không còn lượt nào thì xoá dòng. Trả false khi có ô xung đột, hoặc "stale" khi thể thức/người thi đã đổi.
 */
export async function saveCompResult(values: { compId: number; competitorId: number; eventId: string; format: CompFormat; attempts: CompAttempts; base: CompAttempts }): Promise<boolean | "stale"> {
  const db = await requireDb();
  const { base, attempts: next, format, ...key } = values;
  return db.transaction(async tx => {
    // Cùng thứ tự khoá với sửa giải: không để thể thức đổi sau khi kiểm tra nhưng trước khi ghi.
    const [comp] = await tx.select({ events: cfopGroupComps.events }).from(cfopGroupComps)
      .where(eq(cfopGroupComps.id, key.compId)).for("update");
    if (!comp || toEvents(comp.events).find(event => event.eventId === key.eventId)?.format !== format
      || next.length !== attemptCount(format) || base.length !== attemptCount(format)) return "stale";
    // Khoá dòng người thi để hai lần lưu cùng lúc xếp hàng, kể cả khi chưa có dòng kết quả nào.
    const [competitor] = await tx.select({ id: cfopGroupCompCompetitors.id }).from(cfopGroupCompCompetitors)
      .where(and(eq(cfopGroupCompCompetitors.id, key.competitorId), eq(cfopGroupCompCompetitors.compId, key.compId))).for("update");
    if (!competitor) return "stale";
    const where = and(eq(cfopGroupCompResults.competitorId, key.competitorId), eq(cfopGroupCompResults.eventId, key.eventId));
    const [row] = await tx.select({ attempts: cfopGroupCompResults.attempts }).from(cfopGroupCompResults).where(where);
    const merged = mergeAttempts(next.length, row ? toAttempts(row.attempts) : [], base, next);
    if (!merged) return false;
    if (merged.every(attempt => attempt === null)) {
      await tx.delete(cfopGroupCompResults).where(where);
      return true;
    }
    const attempts = JSON.stringify(merged);
    await tx.insert(cfopGroupCompResults).values({ ...key, attempts }).onDuplicateKeyUpdate({ set: { attempts } });
    return true;
  });
}
