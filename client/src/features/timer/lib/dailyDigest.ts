export function dayKey(ms: number): string {
  const date = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export type DailyDigest = {
  todayCount: number;
  streak: number;
};

export function dailyDigest(
  entries: ReadonlyArray<{ createdAt: number; id?: string; deletedAt?: number }>,
  now = Date.now(),
): DailyDigest {
  const reference = new Date(now);
  if (!Number.isFinite(reference.getTime())) return { todayCount: 0, streak: 0 };
  const today = dayKey(now);
  const deleted = new Set(entries.filter(entry => entry.id && entry.deletedAt !== undefined).map(entry => entry.id));
  const seen = new Set<string>();
  const days = new Set<string>();
  let todayCount = 0;
  for (const entry of entries) {
    // Imported/synchronized timestamps after the reference moment cannot
    // fulfill today's goal or extend the recorded streak in advance.
    if (!Number.isFinite(entry.createdAt) || entry.createdAt > now ||
      !Number.isFinite(new Date(entry.createdAt).getTime()) || entry.deletedAt !== undefined ||
      (entry.id && (deleted.has(entry.id) || seen.has(entry.id)))) continue;
    if (entry.id) seen.add(entry.id);
    const key = dayKey(entry.createdAt);
    days.add(key);
    if (key === today) todayCount += 1;
  }

  let streak = 0;
  // Step through local calendar dates using a UTC calendar cursor, so a
  // skipped hour (or even a skipped local date) cannot stall the loop.
  const cursor = new Date(0);
  cursor.setUTCFullYear(reference.getFullYear(), reference.getMonth(), reference.getDate());
  cursor.setUTCHours(12, 0, 0, 0);
  const cursorKey = () => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${cursor.getUTCFullYear()}-${pad(cursor.getUTCMonth() + 1)}-${pad(cursor.getUTCDate())}`;
  };
  if (!days.has(today)) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (days.has(cursorKey())) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return { todayCount, streak };
}
