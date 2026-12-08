export type HoldDuration = { years: number; months: number; days: number };

const DAY = 86_400_000;

function addMonths(year: number, month: number, day: number, months: number) {
  const total = year * 12 + (month - 1) + months;
  const y = Math.floor(total / 12);
  const m = total % 12;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(day, last));
}

/** Whole years, months and days between two ISO dates (YYYY-MM-DD). */
export function holdDuration(from: string, to: string): HoldDuration | null {
  const start = /^(\d{4})-(\d{2})-(\d{2})$/.exec(from);
  const end = /^(\d{4})-(\d{2})-(\d{2})$/.exec(to);
  if (!start || !end) return null;
  const [sy, sm, sd] = [Number(start[1]), Number(start[2]), Number(start[3])];
  const endMs = Date.UTC(Number(end[1]), Number(end[2]) - 1, Number(end[3]));
  if (endMs < Date.UTC(sy, sm - 1, sd)) return null;
  let months = (Number(end[1]) - sy) * 12 + (Number(end[2]) - sm);
  while (months > 0 && addMonths(sy, sm, sd, months) > endMs) months -= 1;
  const days = Math.round((endMs - addMonths(sy, sm, sd, months)) / DAY);
  return { years: Math.floor(months / 12), months: months % 12, days };
}

export function holdDays(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Number.isFinite(a) && Number.isFinite(b) ? Math.max(0, Math.round((b - a) / 86_400_000)) : 0;
}

export function holdLabel(duration: HoldDuration | null, language: "vi" | "en"): string {
  if (!duration) return "";
  const { years, months, days } = duration;
  const vi = language === "vi";
  if (years >= 1) return vi ? `${years} năm${months ? ` ${months} tháng` : ""}` : `${years}y${months ? ` ${months}m` : ""}`;
  if (months >= 1) return vi ? `${months} tháng` : `${months} mo`;
  return vi ? `${days} ngày` : `${days} d`;
}
