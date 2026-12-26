import { COMP_ATTEMPT_MAX_MS, sameAttempt, type CompAttempt, type CompAttempts, type CompPenalty } from "@shared/groupComp";
import { parseTypedTime } from "@/features/timer/lib/typedTime";

export type AttemptField = { text: string; penalty: CompPenalty };

/** Lượt đã lưu thành chữ trong ô nhập: thời gian trên đồng hồ, chưa cộng +2. */
export function attemptField(attempt: CompAttempt | null | undefined): AttemptField {
  if (!attempt) return { text: "", penalty: "none" };
  if (attempt.penalty === "DNF" || attempt.penalty === "DNS") return { text: "", penalty: attempt.penalty };
  const centis = Math.floor(attempt.ms / 10);
  const minutes = Math.floor(centis / 6000);
  const seconds = ((centis % 6000) / 100).toFixed(2);
  return { text: minutes ? `${minutes}:${seconds.padStart(5, "0")}` : seconds, penalty: attempt.penalty };
}

/** Ô trống là null (chưa nhập); chữ không hiểu được là undefined. */
export function fieldAttempt(field: AttemptField): CompAttempt | null | undefined {
  if (field.penalty === "DNF" || field.penalty === "DNS") return { ms: 0, penalty: field.penalty };
  if (!field.text.trim()) return field.penalty === "none" ? null : undefined;
  const ms = parseTypedTime(field.text);
  return ms === null || ms < 10 || ms > COMP_ATTEMPT_MAX_MS ? undefined : { ms, penalty: field.penalty };
}

/** Người ghi đã đổi ô này so với giờ họ được thấy chưa. */
export function fieldTouched(field: AttemptField, base: CompAttempt | null): boolean {
  const original = attemptField(base);
  return field.text !== original.text || field.penalty !== original.penalty;
}

/** Giờ đang lưu vừa đổi: ô chưa sửa thì hiện giờ mới, ô đang sửa thì giữ nguyên để còn báo xung đột. */
export function rebaseFields(fields: AttemptField[], base: CompAttempts, live: CompAttempts) {
  const next = { fields: [...fields], base: [...base] };
  fields.forEach((field, index) => {
    const value = live[index] ?? null;
    if (sameAttempt(value, base[index]) || fieldTouched(field, base[index] ?? null)) return;
    next.fields[index] = attemptField(value);
    next.base[index] = value;
  });
  return next;
}
