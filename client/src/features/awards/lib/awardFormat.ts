import type { AwardCategory } from "@shared/awards";
import type { Language, Translate } from "@/lib/i18n";
import { formatShortSolveTime } from "@/lib/formatShortSolveTime";

/** "tháng 12/2026" hoặc "December 2026". */
export function awardMonthLabel(month: string, language: Language) {
  const [year, index] = month.split("-").map(Number);
  if (language === "vi") return `tháng ${index}/${year}`;
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, index - 1, 1)));
}

/** Số ngày còn lại của mùa, tính cả hôm nay. */
export function awardDaysLeft(endsAt: number, now: number = Date.now()) {
  return Math.max(1, Math.ceil((endsAt - now) / 86_400_000));
}

/** Số liệu đạt giải viết thành chữ, mỗi hạng mục một đơn vị. */
export function awardValueLabel(category: AwardCategory, value: number, t: Translate) {
  switch (category) {
    case "fastest333":
    case "fastest333oh":
      return formatShortSolveTime(value);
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
