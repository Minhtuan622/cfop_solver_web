import type { Handlers } from "./h";

export const SCRAMBLE = "R2 U' F2 D B2 U2 R2 D' L2 F2 U' R' F' L D2 B' U R' F2 D'";
export const result = (elapsedMs: number, penalty = "none") => ({ elapsedMs, inspectionMs: 0, penalty });
type RoomOptions = { state?: "waiting" | "running" | "submitted" | "finished"; host?: boolean; spectator?: boolean; players?: number; done?: number; round?: number; messages?: number; roundId?: number };
export function room({ state = "running", host = false, spectator = false, players = 2, done, round = 1, messages = 0, roundId = 9 }: RoomOptions = {}) {
  const meIn = !spectator;
  const people = Array.from({ length: players }, (_, i) => ({ accountId: i === 0 ? 701 : i + 1, displayName: i === 0 ? "Minh" : `Người thi ${i + 1} có tên khá dài để thử`, role: "player" }));
  const submitted = done ?? (state === "submitted" ? 1 : state === "finished" ? players : 0);
  return {
    room: { id: 1, code: "ABCD", name: "Phòng QA", eventId: "333", format: "ao5", status: state === "waiting" ? "waiting" : state === "finished" ? "finished" : "active", currentRound: state === "waiting" ? 0 : round, maxPlayers: 12, multiBlindCubes: 2 },
    members: [...people.slice(meIn ? 0 : 1), ...(spectator ? [{ accountId: 701, displayName: "Minh", role: "spectator" }] : [])],
    players: people.slice(meIn ? 0 : 1).map((person, i) => ({ accountId: person.accountId, displayName: person.displayName, currentResult: i < submitted ? result(10_870 + i * 500, i === 1 ? "+2" : "none") : null })),
    activeRound: state === "running" || state === "submitted" ? { id: roundId, sequence: round, scramble: SCRAMBLE, scrambleBundle: [SCRAMBLE] } : null,
    canStartRound: host, isHost: host, isModerator: false, isSpectator: spectator, roundLimit: 5,
    standings: state === "waiting" ? [] : people.map((person, i) => ({ accountId: person.accountId, displayName: person.displayName, lastResult: result(10_870 + i * 500), solves: 5, score: 10_870 + i * 500, best: 10_000 + i * 400})),
    messages: Array.from({ length: messages }, (_, i) => ({ id: i + 1, accountId: 2, displayName: "Người thi 2", content: `Tin nhắn số ${i + 1}`, createdAt: "2026-12-29T03:00:00.000Z" })),
    moderationLogs: [], integrityFlags: [], onlineSpectators: [], onlineSpectatorCount: 0,
  };
}
export const DATE = "2026-12-29";
export const daily = (over: Handlers = {}): Handlers => ({
  "daily.today": { dateKey: DATE, weekStart: "2026-12-28", events: [] },
  "daily.scramble": { dateKey: DATE, scramble: SCRAMBLE },
  "daily.me": { streak: 0, bestStreak: 5, totalDays: 7, recent: [], history: [] },
  "daily.leaderboard": (input: any) => ({ dateKey: input?.dateKey ?? DATE, period: input?.period ?? "day", total: 0, top: [], myRank: null, scope: input?.scope ?? "all" }),
  "groups.mine": [], ...over,
});
