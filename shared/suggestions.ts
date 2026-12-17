/** Số gợi ý kết bạn trả về mỗi lần. */
export const SUGGESTION_LIMIT = 12;
/** Danh sách giải WCA của một tài khoản được chép lại sau chừng này thời gian. */
export const WCA_COMPETITION_SYNC_MS = 12 * 60 * 60 * 1000;
/** Số giải tối đa lưu cho một người (người thi nhiều giải nhất cũng chưa tới con số này). */
export const WCA_COMPETITION_LINK_LIMIT = 600;

export type SuggestionReason =
  | { kind: "competition"; competitionId: string; name: string; count: number }
  | { kind: "group"; groupId: number; name: string; count: number }
  | { kind: "province"; province: string };

export type SuggestionSignals = {
  /** Giải chung, mới nhất trước. */
  competitions: { competitionId: string; name: string; startDate: string }[];
  groups: { groupId: number; name: string }[];
  sameProvince: string | null;
  mutualFriends: number;
};

/** Điểm để xếp gợi ý: cùng giải nặng nhất, rồi cùng nhóm, bạn chung, cùng tỉnh. */
export function suggestionScore(signals: SuggestionSignals) {
  return (
    Math.min(signals.competitions.length, 5) * 4 +
    Math.min(signals.groups.length, 3) * 3 +
    Math.min(signals.mutualFriends, 5) * 2 +
    (signals.sameProvince ? 2 : 0)
  );
}

/** Lý do hiện dưới tên, theo thứ tự mạnh nhất trước. */
export function suggestionReasons(signals: SuggestionSignals): SuggestionReason[] {
  const reasons: SuggestionReason[] = [];
  const [competition] = signals.competitions;
  if (competition)
    reasons.push({ kind: "competition", competitionId: competition.competitionId, name: competition.name, count: signals.competitions.length });
  const [group] = signals.groups;
  if (group) reasons.push({ kind: "group", groupId: group.groupId, name: group.name, count: signals.groups.length });
  if (signals.sameProvince) reasons.push({ kind: "province", province: signals.sameProvince });
  return reasons;
}
