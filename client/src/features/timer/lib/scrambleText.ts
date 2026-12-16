export type ScrambleSize = "sm" | "md" | "lg";

/**
 * Cỡ chữ của dòng xáo theo lựa chọn của người dùng và độ dài xáo.
 * Xáo dài (6x6, 7x7, megaminx) tự nhỏ chữ lại để cả xáo, đồng hồ và dải lượt gần đây
 * cùng nằm gọn trong một màn hình, không phải cuộn.
 */
const TIERS = [
  "text-xs sm:text-sm leading-snug tracking-normal",
  "text-sm sm:text-base leading-snug tracking-normal",
  "text-base sm:text-lg leading-relaxed tracking-wide",
  "text-lg sm:text-2xl leading-relaxed tracking-wide",
  "text-xl sm:text-3xl leading-relaxed tracking-wide",
] as const;

const BASE: Record<ScrambleSize, number> = { sm: 2, md: 3, lg: 4 };

/** Số bậc phải thu nhỏ theo số ký tự của xáo (khoảng trắng gộp lại). */
export function scrambleShrinkSteps(scramble: string): number {
  const length = scramble.replace(/\s+/g, " ").trim().length;
  if (length > 300) return 3;
  if (length > 180) return 2;
  if (length > 90) return 1;
  return 0;
}

export function scrambleTextClass(size: ScrambleSize, scramble: string): string {
  const tier = Math.max(0, BASE[size] - scrambleShrinkSteps(scramble));
  return `break-words text-balance mb-4 pad:mb-2 font-mono font-semibold ${TIERS[tier]}`;
}
