const MAX_MS = 24 * 60 * 60 * 1000;

/**
 * Thời gian gõ tay từ đồng hồ ngoài: "12.34", "1:02.34", hoặc chỉ gõ số như csTimer
 * ("1234" là 12.34, "10234" là 1:02.34). Trả về mili giây, hoặc null nếu không hiểu được.
 */
export function parseTypedTime(raw: string): number | null {
  const text = raw.trim().replace(",", ".");
  let hours = 0;
  let minutes = 0;
  let seconds = 0;
  if (/^\d{1,8}$/.test(text)) {
    const digits = text.padStart(8, "0");
    hours = Number(digits.slice(0, 2));
    minutes = Number(digits.slice(2, 4));
    seconds = Number(digits.slice(4)) / 100;
  } else {
    const match = text.match(/^(?:(?:(\d{1,2}):)?(\d{1,2}):)?(\d{1,5}(?:\.\d{1,3})?)$/);
    if (!match) return null;
    hours = Number(match[1] ?? 0);
    minutes = Number(match[2] ?? 0);
    seconds = Number(match[3]);
  }
  if (minutes > 0 && seconds >= 60) return null;
  if (hours > 0 && minutes >= 60) return null;
  const ms = Math.round(((hours * 60 + minutes) * 60 + seconds) * 1000);
  return ms > 0 && ms <= MAX_MS ? ms : null;
}
