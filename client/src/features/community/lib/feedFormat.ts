import type { FeedAchievement, FeedRecordKey } from "@shared/feed";
import { isTimerEventId, timerEventLabel } from "@shared/timerEvents";
import { formatCentiseconds } from "@shared/wcaLive";

type Language = "vi" | "en";

/** Thời gian kiểu WCA ("9.84", "1:02.34"), gọn hơn đồng hồ bấm giờ khi khoe trên bảng tin. */
export function feedTime(ms: number) {
  return formatCentiseconds(Math.max(1, Math.floor(ms / 10))) ?? "";
}

export function feedRelativeTime(createdAt: Date | string | number, language: Language, now = Date.now()) {
  const minutes = Math.max(0, Math.round((now - new Date(createdAt).getTime()) / 60_000));
  const format = new Intl.RelativeTimeFormat(language === "vi" ? "vi" : "en", { numeric: "auto" });
  if (minutes < 1) return format.format(0, "minute");
  if (minutes < 60) return format.format(-minutes, "minute");
  if (minutes < 1440) return format.format(-Math.round(minutes / 60), "hour");
  if (minutes < 7 * 1440) return format.format(-Math.round(minutes / 1440), "day");
  return new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-US", { day: "numeric", month: "short", year: "numeric" }).format(new Date(createdAt));
}

const RECORD_LABEL: Record<FeedRecordKey, string> = { single: "Single", ao5: "Ao5", ao12: "Ao12" };

export function feedEventLabel(eventId: string, language: Language) {
  return isTimerEventId(eventId) ? timerEventLabel(eventId, language) : eventId;
}

/** Dòng tiêu đề và con số lớn cho khối thành tích; null với bài chỉ có lời nhắn. */
export function feedAchievementParts(
  achievement: FeedAchievement,
  language: Language,
  t: (key: string, values?: Record<string, string | number>) => string,
): { title: string; value: string | null; records?: { label: string; value: string }[] } | null {
  if (achievement.kind === "pb" && achievement.more?.length) {
    const records = [achievement, ...achievement.more].map(item => ({ label: RECORD_LABEL[item.record], value: feedTime(item.valueMs) }));
    return {
      title: t("feed.achievement.pbMany", { event: feedEventLabel(achievement.eventId, language) }),
      // Chỗ chỉ có một dòng chữ (danh sách nổi bật) đọc chuỗi này.
      value: records.map(item => `${item.label} ${item.value}`).join(" · "),
      records,
    };
  }
  if (achievement.kind === "pb")
    return {
      title: t("feed.achievement.pb", { record: RECORD_LABEL[achievement.record], event: feedEventLabel(achievement.eventId, language) }),
      value: feedTime(achievement.valueMs),
    };
  if (achievement.kind === "competition") {
    // Điểm FMC là số bước và MBLD là số khối nên chỉ hiện hạng.
    const showScore = achievement.scoreMs !== null && achievement.eventId !== "333fm" && achievement.eventId !== "333mbf";
    return {
      title: t("feed.achievement.competition", {
        rank: achievement.rank,
        players: achievement.players,
        room: achievement.roomName,
        event: feedEventLabel(achievement.eventId, language),
      }),
      value: showScore ? feedTime(achievement.scoreMs!) : null,
    };
  }
  if (achievement.kind === "streak")
    return { title: t("feed.achievement.streak", { days: achievement.days }), value: null };
  return null;
}
