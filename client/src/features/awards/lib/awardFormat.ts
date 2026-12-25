import { fastestEvent } from "@shared/awards";
import type { Language, Translate } from "@/lib/i18n";
import { formatShortSolveTime } from "@/lib/formatShortSolveTime";
import { timerEventLabel } from "@/lib/timerEvents";

/** Tên một hạng mục; giải nhanh nhất ghép tên nội dung Rubik. */
export function awardName(category: string, t: Translate, language: Language) {
  const eventId = fastestEvent(category);
  return eventId ? t("awards.fastestName", { event: timerEventLabel(eventId, language) }) : t(`awards.${category}`);
}

/** Số ngày bầu chọn còn lại, tính cả hôm nay. */
export function awardDaysLeft(closesAt: number, now: number = Date.now()) {
  return Math.max(1, Math.ceil((closesAt - now) / 86_400_000));
}

/** Số liệu đạt giải viết thành chữ, mỗi hạng mục một đơn vị. */
export function awardValueLabel(category: string, value: number, t: Translate) {
  if (fastestEvent(category)) return formatShortSolveTime(value);
  switch (category) {
    case "diligent":
      return t("awards.value.days", { count: value });
    case "improved":
      // Máy chủ gửi phần vạn: 1234 là 12,3%.
      return t("awards.value.improved", { percent: (value / 100).toFixed(1) });
    case "roomWins":
      return t("awards.value.wins", { count: value });
    case "topPost":
      return t("awards.value.reactions", { count: value });
    default:
      return t("awards.value.votes", { count: value });
  }
}
