import {
  findCfopAccountWcaById,
  findSocialAccount,
  findWcaCompetitionSync,
  mutualFriendCounts,
  relationsWith,
  NO_RELATION,
  saveWcaCompetitionLinks,
  sameProvinceCandidates,
  sharedCompetitionCandidates,
  sharedGroupCandidates,
  suggestionExclusions,
  suggestionPeople,
} from "../db";
import { SUGGESTION_LIMIT, WCA_COMPETITION_SYNC_MS, suggestionReasons, suggestionScore, type SuggestionSignals } from "../../shared/suggestions";
import { PROVINCE_ABROAD } from "../../shared/provinces";
import { getWcaMyCompetitions } from "./wca/myCompetitions";
import type { WcaMyCompetitions } from "./wca/types";
import type { WcaCallerKey } from "./wca/http";

function competitionLinks(result: WcaMyCompetitions) {
  return [...result.upcoming, ...result.past.items].map(entry => ({
    competitionId: entry.competition.id,
    name: entry.competition.name,
    startDate: entry.competition.startDate,
  }));
}

/** Lưu lại danh sách giải vừa đọc từ WCA để tìm người cùng thi. Lỗi ở đây không được làm hỏng trang đang mở. */
export async function rememberWcaCompetitions(accountId: number, result: WcaMyCompetitions, now = Date.now()) {
  try {
    const sync = await findWcaCompetitionSync(accountId);
    if (sync && sync.wcaId === result.wcaId && now - sync.syncedAt < WCA_COMPETITION_SYNC_MS / 2) return;
    await saveWcaCompetitionLinks(accountId, result.wcaId, competitionLinks(result), now);
  } catch (error) {
    console.warn("[Suggestions] Save WCA competitions failed:", error);
  }
}

/** Chép danh sách giải của chính người xem nếu chưa có hay đã cũ, để gợi ý luôn có giải của họ. */
async function refreshOwnCompetitions(accountId: number, caller: WcaCallerKey, now: number) {
  const account = await findCfopAccountWcaById(accountId);
  if (!account?.wcaId) return;
  const sync = await findWcaCompetitionSync(accountId);
  if (sync && sync.wcaId === account.wcaId && now - sync.syncedAt < WCA_COMPETITION_SYNC_MS) return;
  try {
    const result = await getWcaMyCompetitions(account.wcaId, caller);
    await saveWcaCompetitionLinks(accountId, result.wcaId, competitionLinks(result), now);
  } catch (error) {
    // WCA lỗi hay chậm thì vẫn gợi ý theo nhóm và tỉnh, lần sau thử lại.
    console.warn("[Suggestions] WCA competitions unavailable:", error);
  }
}

export async function friendSuggestions(accountId: number, caller: WcaCallerKey, now = Date.now()) {
  await refreshOwnCompetitions(accountId, caller, now);
  const [viewer, exclude, competitions, groups] = await Promise.all([
    findSocialAccount(accountId),
    suggestionExclusions(accountId),
    sharedCompetitionCandidates(accountId),
    sharedGroupCandidates(accountId),
  ]);
  // "Ở nước ngoài" không phải một nơi cụ thể nên không dùng để gợi ý.
  const province = viewer?.province && viewer.province !== PROVINCE_ABROAD ? viewer.province : "";
  const nearby = await sameProvinceCandidates(accountId, province, exclude);

  const candidateIds = [...new Set([...competitions.keys(), ...groups.keys(), ...nearby])].filter(id => !exclude.has(id));
  const people = await suggestionPeople(candidateIds);
  const mutual = await mutualFriendCounts(accountId, people.map(person => person.id));

  const ranked = people
    .map(person => {
      const signals: SuggestionSignals = {
        competitions: competitions.get(person.id) ?? [],
        groups: groups.get(person.id) ?? [],
        sameProvince: province && person.province === province ? province : null,
        mutualFriends: mutual.get(person.id) ?? 0,
      };
      return { person, signals, score: suggestionScore(signals) };
    })
    .filter(entry => entry.score > 0)
    .sort((left, right) => right.score - left.score || left.person.id - right.person.id)
    .slice(0, SUGGESTION_LIMIT);

  const relations = await relationsWith(accountId, ranked.map(entry => entry.person.id));
  return ranked.map(({ person, signals }) => {
    const { province: _province, ...rest } = person;
    return {
      ...rest,
      relation: relations.get(person.id) ?? NO_RELATION,
      mutualFriends: signals.mutualFriends,
      reasons: suggestionReasons(signals),
    };
  });
}
