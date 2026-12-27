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
import { provinceName } from "../../shared/provinces";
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

/** Both suggestion modes require publication of a concrete Vietnamese province.
 * "Outside Vietnam", invalid legacy IDs, private and unavailable profiles are
 * never location-matching inputs. */
function publishedVietnamProvince(viewer: { province: string; isPrivate: boolean } | null) {
  return viewer && !viewer.isPrivate && provinceName(viewer.province) ? viewer.province : "";
}

export async function friendSuggestions(accountId: number, caller: WcaCallerKey, now = Date.now()) {
  await refreshOwnCompetitions(accountId, caller, now);
  const [viewer, exclude, competitions, groups] = await Promise.all([
    findSocialAccount(accountId),
    suggestionExclusions(accountId),
    sharedCompetitionCandidates(accountId),
    sharedGroupCandidates(accountId),
  ]);
  const province = publishedVietnamProvince(viewer);
  const nearby = province ? await sameProvinceCandidates(accountId, province, exclude) : [];

  const candidateIds = [...new Set([...competitions.keys(), ...groups.keys(), ...nearby])].filter(id => !exclude.has(id));
  const people = await suggestionPeople(candidateIds);
  const mutual = await mutualFriendCounts(accountId, people.map(person => person.id));
  const rank = (currentProvince: string) => people
    .filter(person => !person.isPrivate && (competitions.has(person.id) || groups.has(person.id) || (currentProvince && person.province === currentProvince)))
    .map(person => {
      const signals: SuggestionSignals = {
        competitions: competitions.get(person.id) ?? [],
        groups: groups.get(person.id) ?? [],
        sameProvince: currentProvince && person.province === currentProvince ? currentProvince : null,
        mutualFriends: mutual.get(person.id) ?? 0,
      };
      return { person, signals, score: suggestionScore(signals) };
    })
    .filter(entry => entry.score > 0)
    .sort((left, right) => right.score - left.score || left.person.id - right.person.id)
    .slice(0, SUGGESTION_LIMIT);

  let ranked = rank(province);
  let relations = await relationsWith(accountId, ranked.map(entry => entry.person.id));
  // Recheck after the candidate and relation queries. If publication changed,
  // discard province-only candidates and re-rank the independent reasons.
  if (province && publishedVietnamProvince(await findSocialAccount(accountId)) !== province) {
    ranked = rank("");
    relations = await relationsWith(accountId, ranked.map(entry => entry.person.id));
  }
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

/** Separate, explicitly requested province discovery. The province comes only
 * from the signed-in viewer's published profile, never from request data. No
 * WCA sync, location collection, or unrestricted province/user search is done. */
export async function provinceSuggestions(accountId: number) {
  const viewer = await findSocialAccount(accountId);
  const province = publishedVietnamProvince(viewer);
  if (!province) {
    return { viewerId: accountId, status: "unavailable" as const, people: [] };
  }

  const exclude = await suggestionExclusions(accountId);
  const candidateIds = [...new Set(await sameProvinceCandidates(accountId, province, exclude))]
    .filter(id => id !== accountId && !exclude.has(id));
  const candidates = new Set(candidateIds);
  // Recheck privacy and province on the actual profile row: either can have
  // changed since the initial candidate query. Omit stale/out-of-scope rows.
  const people = (await suggestionPeople(candidateIds)).filter(person =>
    candidates.has(person.id) && person.province === province && person.isPrivate === false
  );
  const ids = people.map(person => person.id);
  const [mutual, relations] = await Promise.all([
    mutualFriendCounts(accountId, ids),
    relationsWith(accountId, ids),
  ]);
  if (publishedVietnamProvince(await findSocialAccount(accountId)) !== province) {
    return { viewerId: accountId, status: "unavailable" as const, people: [] };
  }
  const ranked = people.flatMap(person => {
    const relation = relations.get(person.id);
    // Exclusions are also checked against current relationships before returning
    // public data, in case a request/block/follow has changed while querying.
    if (!relation || relation.blockedByMe || relation.blockedByThem || relation.friend ||
        relation.requestSent || relation.requestReceived || relation.following || relation.followPending) return [];
    return [{ person, relation, mutualFriends: mutual.get(person.id) ?? 0 }];
  }).sort((left, right) => right.mutualFriends - left.mutualFriends || left.person.id - right.person.id)
    .slice(0, SUGGESTION_LIMIT);
  return {
    viewerId: accountId,
    status: "ready" as const,
    people: ranked.map(({ person, relation, mutualFriends }) => ({
      id: person.id,
      displayName: person.displayName,
      avatarUrl: person.avatarUrl,
      wcaId: person.wcaId,
      isPrivate: false,
      relation,
      mutualFriends,
      reasons: suggestionReasons({ competitions: [], groups: [], sameProvince: province, mutualFriends }),
    })),
  };
}
