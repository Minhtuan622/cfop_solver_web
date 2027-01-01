import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", () => ({
  findCompetitionRoomByCode: vi.fn(),
  findCompetitionMember: vi.fn(),
  listCompetitionMembers: vi.fn(),
  listCompetitionMembersForRooms: vi.fn(),
  getCompetitionActiveRound: vi.fn(),
  getCompetitionRound: vi.fn(),
  findCompetitionResult: vi.fn(),
  submitCompetitionResult: vi.fn(),
  createCompetitionRoom: vi.fn(),
  joinCompetitionRoom: vi.fn(),
  leaveCompetitionRoom: vi.fn(),
  markCompetitionMemberRemoved: vi.fn(),
  createCompetitionModerationLog: vi.fn(),
  deleteCompetitionRoom: vi.fn(),
  touchCompetitionMember: vi.fn(),
  updateCompetitionMemberRole: vi.fn(),
  createCompetitionMessage: vi.fn(),
  createCompetitionRematch: vi.fn(),
  finishCompetitionRound: vi.fn(),
  startCompetitionRound: vi.fn(),
  listFinishedCompetitionRoomsForAccount: vi.fn(),
  listCompetitionResults: vi.fn(),
  listCompetitionResultsForRooms: vi.fn(),
  listCompetitionMessages: vi.fn(),
  listCompetitionModerationLogs: vi.fn(),
  findLatestCompetitionModerationLog: vi.fn(),
  listFinishedCompetitionResultsBetween: vi.fn(),
  finishCompetitionRoom: vi.fn(),
  setCompetitionRoomHost: vi.fn(),
  setCompetitionRoomAllowGuests: vi.fn(),
  findCompetitionGuest: vi.fn(),
  joinCompetitionRoomAsGuest: vi.fn(),
  deleteStaleCompetitionGuests: vi.fn(),
}));

vi.mock("./services/competition", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./services/competition")>()),
  createCompetitionScrambleBundle: vi.fn(async () => ["R U R' U'"]),
}));

import { appRouter } from "./routers";
import { createCompetitionScrambleBundle } from "./services/competition";
import { roundStartLimiter } from "./routers/competitionState";
import { leaderboardCache } from "./routers/competition";
import { finishCompetitionRoom, setCompetitionRoomHost, findCompetitionGuest, joinCompetitionRoomAsGuest, leaveCompetitionRoom, finishCompetitionRound, createCompetitionMessage, createCompetitionModerationLog, createCompetitionRematch, createCompetitionRoom, deleteCompetitionRoom, findCompetitionMember, findCompetitionResult, findCompetitionRoomByCode, findLatestCompetitionModerationLog, getCompetitionActiveRound, getCompetitionRound, joinCompetitionRoom, listCompetitionMembers, listCompetitionMembersForRooms, listCompetitionMessages, listCompetitionModerationLogs, listCompetitionResults, listCompetitionResultsForRooms, listFinishedCompetitionRoomsForAccount, listFinishedCompetitionResultsBetween, markCompetitionMemberRemoved, startCompetitionRound, submitCompetitionResult, touchCompetitionMember, updateCompetitionMemberRole } from "./db";

const room = { allowGuests: true, id: 9, code: "ABC123", name: "Test room", hostAccountId: 1, status: "waiting", format: "ao5" as const, eventId: "333", multiBlindCubes: 2, maxPlayers: 8, currentRound: 0, createdAt: new Date(), updatedAt: new Date() };
const ctx = { cfopAccount: { id: 1, email: "host@example.com", displayName: "Host", bio: "", avatarUrl: "", goalMs: null, createdAt: new Date(), lastSignedIn: new Date() }, req: {}, res: {} } as unknown as TrpcContext;

describe("competition router", () => {
  beforeEach(() => { vi.clearAllMocks(); leaderboardCache.invalidate(); roundStartLimiter.reset?.(); });

  describe("round start intent", () => {
    const players = [1,2].map(accountId => ({ accountId, displayName: String(accountId), avatarUrl: "", role: "player" as const, joinedAt: new Date(), lastSeen: new Date() }));
    const row = (sequence: number) => ({ id: 80+sequence, roomId: room.id, sequence, scramble: "R U R' U'", status: "active" as const, startedAt: new Date(), completedAt: null });
    const snapshot = (currentRound: number) => {
      vi.mocked(findCompetitionRoomByCode).mockResolvedValue({ ...room, currentRound, status: currentRound ? "active" : "waiting" });
      vi.mocked(listCompetitionMembers).mockResolvedValue(players);
      vi.mocked(createCompetitionScrambleBundle).mockResolvedValue(["R U R' U'"]);
      vi.mocked(startCompetitionRound).mockResolvedValue(row(currentRound+1));
    };
    it.each([
      { currentRound: 2, expectedRound: { roomId: room.id, sequence: 1 } },
      { currentRound: 1, expectedRound: { roomId: room.id, sequence: 0 } },
      { currentRound: 2, expectedRound: { roomId: room.id+1, sequence: 2 } },
    ])("rejects stale room/round intent without scramble or writes: %o", async ({currentRound, expectedRound}) => {
      snapshot(currentRound);
      await expect(appRouter.createCaller(ctx).competition.startRound({ code: room.code, expectedRound })).rejects.toMatchObject({code: "CONFLICT", message: "Scramble mới đã được mở rồi."});
      expect(createCompetitionScrambleBundle).not.toHaveBeenCalled();
      expect(startCompetitionRound).not.toHaveBeenCalled();
      expect(finishCompetitionRound).not.toHaveBeenCalled();
    });
    it("accepts a matching initial sequence zero and matching active round", async () => {
      const c = appRouter.createCaller(ctx);
      snapshot(0);
      await expect(c.competition.startRound({code:room.code, expectedRound:{roomId:room.id,sequence:0}})).resolves.toMatchObject({sequence:1});
      expect(startCompetitionRound).toHaveBeenLastCalledWith(room.id,1,"R U R' U'",undefined);
      snapshot(1);
      await expect(c.competition.startRound({code:room.code, expectedRound:{roomId:room.id,sequence:1}})).resolves.toMatchObject({sequence:2});
      expect(startCompetitionRound).toHaveBeenLastCalledWith(room.id,2,"R U R' U'",undefined);
    });
    it("two simultaneous matching intents retain the existing sequence fence; one wins", async () => {
      snapshot(1);
      vi.mocked(startCompetitionRound).mockResolvedValueOnce(row(2)).mockResolvedValueOnce(null);
      const c = appRouter.createCaller(ctx);
      const intent = {code:room.code,expectedRound:{roomId:room.id,sequence:1}};
      const results = await Promise.allSettled([c.competition.startRound(intent),c.competition.startRound(intent)]);
      expect(results.filter(x => x.status === "fulfilled")).toHaveLength(1);
      expect(results.find(x => x.status === "rejected")).toMatchObject({reason:{code:"CONFLICT"}});
      expect(vi.mocked(startCompetitionRound).mock.calls.map(x=>x[1])).toEqual([2,2]);
      expect(finishCompetitionRound).not.toHaveBeenCalled();
    });
    it("keeps existing code-only callers compatible", async () => {
      snapshot(2);
      await expect(appRouter.createCaller(ctx).competition.startRound({code:room.code})).resolves.toMatchObject({sequence:3});
      expect(startCompetitionRound).toHaveBeenLastCalledWith(room.id,3,"R U R' U'",undefined);
    });
  });


  it("lưu event Timer được chọn khi tạo phòng", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(null);
    vi.mocked(createCompetitionRoom).mockResolvedValue({ ...room, eventId: "555bf" });
    await expect(appRouter.createCaller(ctx).competition.create({ name: "5×5 BLD", maxPlayers: 4, format: "ao5", eventId: "555bf" })).resolves.toEqual({ code: room.code });
    expect(createCompetitionRoom).toHaveBeenCalledWith(expect.objectContaining({ name: "5×5 BLD", eventId: "555bf", hostAccountId: 1 }));
  });

  it("không cho chủ phòng bắt đầu lượt khi chưa có hai thành viên", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(room);
    vi.mocked(listCompetitionMembers).mockResolvedValue([{ accountId: 1, displayName: "Host", avatarUrl: "", role: "player", joinedAt: new Date(), lastSeen: new Date() }]);
    await expect(appRouter.createCaller(ctx).competition.startRound({ code: room.code })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(startCompetitionRound).not.toHaveBeenCalled();
  });

  it("chỉ nhận một kết quả đúng lượt từ thành viên phòng", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(room);
    vi.mocked(findCompetitionMember).mockResolvedValue({ id: 3, roomId: room.id, accountId: 1, role: "player", joinedAt: new Date() });
    vi.mocked(getCompetitionActiveRound).mockResolvedValue({ id: 22, roomId: room.id, sequence: 1, scramble: "R U R'", status: "active", startedAt: new Date(), completedAt: null });
    vi.mocked(findCompetitionResult).mockResolvedValue(null);
    vi.mocked(listCompetitionResults).mockResolvedValue([]);
    vi.mocked(submitCompetitionResult).mockResolvedValue({ id: 5, roundId: 22, accountId: 1, elapsedMs: 10_000, inspectionMs: 0, penalty: "none", submittedAt: new Date() });
    await expect(appRouter.createCaller(ctx).competition.submit({ code: room.code, roundId: 22, elapsedMs: 10_000, inspectionMs: 0, penalty: "none" })).resolves.toEqual({ success: true });
    expect(submitCompetitionResult).toHaveBeenCalledWith(expect.objectContaining({ roundId: 22, accountId: 1 }));
  });

  it("lỗi tạo scramble hoặc ghi lượt mới không đóng lượt đang mở", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue({ ...room, status: "active", currentRound: 1 });
    vi.mocked(listCompetitionMembers).mockResolvedValue([1, 2].map(accountId => ({ accountId, displayName: String(accountId), avatarUrl: "", role: "player", joinedAt: new Date(), lastSeen: new Date() })));
    vi.mocked(findCompetitionMember).mockResolvedValue({ id: 3, roomId: room.id, accountId: 1, role: "player", joinedAt: new Date() });
    vi.mocked(getCompetitionActiveRound).mockResolvedValue({ id: 22, roomId: room.id, sequence: 1, scramble: "R U R'", status: "active", startedAt: new Date(), completedAt: null });
    vi.mocked(findCompetitionResult).mockResolvedValue(null);
    vi.mocked(listCompetitionResults).mockResolvedValue([]);
    const caller = appRouter.createCaller(ctx);
    vi.mocked(createCompetitionScrambleBundle).mockRejectedValueOnce(new Error("scramble unavailable"));
    await expect(caller.competition.startRound({ code: room.code })).rejects.toThrow("scramble unavailable");
    expect(startCompetitionRound).not.toHaveBeenCalled();
    vi.mocked(startCompetitionRound).mockRejectedValueOnce(new Error("database unavailable"));
    await expect(caller.competition.startRound({ code: room.code })).rejects.toThrow("database unavailable");
    vi.mocked(startCompetitionRound).mockResolvedValueOnce(null);
    await expect(caller.competition.startRound({ code: room.code })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(finishCompetitionRound).not.toHaveBeenCalled();
    await expect(caller.competition.submit({ code: room.code, roundId: 22, elapsedMs: 10_000, inspectionMs: 0, penalty: "none" })).resolves.toEqual({ success: true });
    expect(submitCompetitionResult).toHaveBeenCalledWith(expect.objectContaining({ roundId: 22, accountId: 1 }));
  });

  it("nhận lượt giải nhanh hơn thời gian đã quan sát", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(room);
    vi.mocked(findCompetitionMember).mockResolvedValue({ id: 3, roomId: room.id, accountId: 1, role: "player", joinedAt: new Date() });
    vi.mocked(getCompetitionActiveRound).mockResolvedValue({ id: 22, roomId: room.id, sequence: 1, scramble: "R U R'", status: "active", startedAt: new Date(Date.now() - 60_000), completedAt: null });
    vi.mocked(findCompetitionResult).mockResolvedValue(null);
    vi.mocked(listCompetitionResults).mockResolvedValue([]);
    await expect(appRouter.createCaller(ctx).competition.submit({ code: room.code, roundId: 22, elapsedMs: 8_000, inspectionMs: 12_000, penalty: "none" })).resolves.toEqual({ success: true });
  });

  it("gắn cờ nhưng vẫn nhận kết quả dài hơn thời gian lượt đã mở", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(room);
    vi.mocked(findCompetitionMember).mockResolvedValue({ id: 3, roomId: room.id, accountId: 1, role: "player", joinedAt: new Date() });
    vi.mocked(getCompetitionActiveRound).mockResolvedValue({ id: 22, roomId: room.id, sequence: 1, scramble: "R U R'", status: "active", startedAt: new Date(), completedAt: null });
    vi.mocked(findCompetitionResult).mockResolvedValue(null);
    vi.mocked(listCompetitionResults).mockResolvedValue([]);
    vi.mocked(submitCompetitionResult).mockResolvedValue({ id: 5, roundId: 22, accountId: 1, elapsedMs: 90_000, inspectionMs: 0, penalty: "none", submittedAt: new Date() });
    await expect(appRouter.createCaller(ctx).competition.submit({ code: room.code, roundId: 22, elapsedMs: 90_000, inspectionMs: 0, penalty: "none" })).resolves.toEqual({ success: true });
    expect(submitCompetitionResult).toHaveBeenCalledWith(expect.objectContaining({ flags: "impossible_time" }));
  });

  it("nhận kết quả nộp trễ của lượt liền trước, từ chối lượt cũ hơn", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(room);
    vi.mocked(findCompetitionMember).mockResolvedValue({ id: 3, roomId: room.id, accountId: 1, role: "player", joinedAt: new Date() });
    vi.mocked(getCompetitionActiveRound).mockResolvedValue({ id: 23, roomId: room.id, sequence: 2, scramble: "R", status: "active", startedAt: new Date(), completedAt: null });
    vi.mocked(getCompetitionRound).mockResolvedValue({ id: 22, roomId: room.id, sequence: 1, scramble: "R", status: "finished", startedAt: new Date(Date.now() - 60_000), completedAt: new Date() });
    vi.mocked(findCompetitionResult).mockResolvedValue(null);
    vi.mocked(listCompetitionResults).mockResolvedValue([]);
    const caller = appRouter.createCaller(ctx);
    await caller.competition.submit({ code: room.code, roundId: 22, elapsedMs: 10_000, inspectionMs: 0, penalty: "none" });
    expect(getCompetitionRound).toHaveBeenCalledWith(room.id, 1);
    expect(submitCompetitionResult).toHaveBeenCalledWith(expect.objectContaining({ roundId: 22 }));
    await expect(caller.competition.submit({ code: room.code, roundId: 21, elapsedMs: 10_000, inspectionMs: 0, penalty: "none" })).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("gắn tin nhắn chat với thành viên và phòng hiện tại", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(room);
    vi.mocked(findCompetitionMember).mockResolvedValue({ id: 3, roomId: room.id, accountId: 1, role: "player", joinedAt: new Date() });
    await expect(appRouter.createCaller(ctx).competition.sendMessage({ code: room.code, content: "Chúc mọi người PB!" })).resolves.toEqual({ success: true });
    expect(createCompetitionMessage).toHaveBeenCalledWith({ roomId: room.id, accountId: 1, content: "Chúc mọi người PB!" });
  });

  it("chỉ tạo Đấu lại khi chủ phòng đã kết thúc trận", async () => {
    const finishedRoom = { ...room, status: "finished" as const, currentRound: 5 };
    vi.mocked(findCompetitionRoomByCode).mockResolvedValueOnce(finishedRoom).mockResolvedValueOnce(null);
    vi.mocked(createCompetitionRematch).mockResolvedValue({ ...finishedRoom, id: 10, code: "NEXT99", name: "Test room · Đấu lại", status: "waiting", currentRound: 0 });
    await expect(appRouter.createCaller(ctx).competition.rematch({ code: room.code })).resolves.toEqual({ code: "NEXT99" });
    expect(createCompetitionRematch).toHaveBeenCalledWith(room.id, expect.any(String));
  });

  it("chủ phòng tính lượt không rời được phòng, người khác rời được", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue({ ...room, status: "active" });
    vi.mocked(findCompetitionMember).mockResolvedValue({ id: 3, roomId: room.id, accountId: 1, role: "player", joinedAt: new Date(), lastSeen: new Date() });
    await expect(appRouter.createCaller(ctx).competition.leave({ code: room.code })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(leaveCompetitionRoom).not.toHaveBeenCalled();
    const guest = { ...ctx, cfopAccount: { ...ctx.cfopAccount, id: 2 } } as unknown as TrpcContext;
    await appRouter.createCaller(guest).competition.leave({ code: room.code });
    expect(leaveCompetitionRoom).toHaveBeenCalledWith(room.id, 2);
  });

  it("trả lịch sử phòng đã kết thúc với thứ hạng cuối của thành viên", async () => {
    const finishedRoom = { ...room, status: "finished" as const, currentRound: 5 };
    vi.mocked(listFinishedCompetitionRoomsForAccount).mockResolvedValue([{ room: finishedRoom, joinedAt: new Date() }]);
    vi.mocked(listCompetitionMembersForRooms).mockResolvedValue([{ roomId: room.id, accountId: 1, displayName: "Host", avatarUrl: "", role: "player", joinedAt: new Date(), lastSeen: new Date() }, { roomId: room.id, accountId: 2, displayName: "Cuber", avatarUrl: "", role: "player", joinedAt: new Date(), lastSeen: new Date() }]);
    vi.mocked(listCompetitionResultsForRooms).mockResolvedValue([
      { roomId: room.id, roundSequence: 1, roundId: 11, accountId: 1, displayName: "Host", avatarUrl: "", elapsedMs: 10_000, inspectionMs: 0, penalty: "none", submittedAt: new Date() },
      { roomId: room.id, roundSequence: 1, roundId: 11, accountId: 2, displayName: "Cuber", avatarUrl: "", elapsedMs: 12_000, inspectionMs: 0, penalty: "none", submittedAt: new Date() },
    ]);
    const history = await appRouter.createCaller(ctx).competition.history();
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ room: { code: room.code }, myRank: 1 });
    expect(touchCompetitionMember).not.toHaveBeenCalled();
    expect(listCompetitionMembersForRooms).toHaveBeenCalledTimes(1);
  });

  it("trả chi tiết từng vòng trong lịch sử của một người chơi", async () => {
    const finishedRoom = { ...room, status: "finished" as const, currentRound: 3 };
    vi.mocked(listFinishedCompetitionRoomsForAccount).mockResolvedValue([{ room: finishedRoom, joinedAt: new Date("2026-08-28T10:00:00Z") }]);
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(finishedRoom);
    vi.mocked(findCompetitionMember).mockResolvedValue({ id: 3, roomId: room.id, accountId: 1, role: "player", joinedAt: new Date() });
    vi.mocked(listCompetitionMembers).mockResolvedValue([{ accountId: 1, displayName: "Host", avatarUrl: "", role: "player", joinedAt: new Date(), lastSeen: new Date() }, { accountId: 2, displayName: "Cuber", avatarUrl: "", role: "player", joinedAt: new Date(), lastSeen: new Date() }]);
    vi.mocked(getCompetitionActiveRound).mockResolvedValue(null);
    vi.mocked(listCompetitionMessages).mockResolvedValue([]);
    vi.mocked(listCompetitionModerationLogs).mockResolvedValue([]);
    vi.mocked(listCompetitionResultsForRooms).mockResolvedValue([
      { roomId: room.id, roundSequence: 1, roundId: 11, accountId: 1, displayName: "Host", avatarUrl: "", elapsedMs: 10_000, inspectionMs: 8_000, penalty: "none", submittedAt: new Date("2026-08-28T10:01:00Z") },
      { roomId: room.id, roundSequence: 1, roundId: 11, accountId: 2, displayName: "Cuber", avatarUrl: "", elapsedMs: 12_000, inspectionMs: 7_000, penalty: "none", submittedAt: new Date("2026-08-28T10:01:05Z") },
      { roomId: room.id, roundSequence: 2, roundId: 12, accountId: 1, displayName: "Host", avatarUrl: "", elapsedMs: 11_000, inspectionMs: 6_000, penalty: "+2", integrityFlags: "too_fast", submittedAt: new Date("2026-08-28T10:02:00Z") },
    ]);
    const history = await appRouter.createCaller(ctx).competition.playerHistory({ accountId: 1 });
    expect(history[0]).toMatchObject({ room: { id: room.id }, myRank: 1, results: [expect.objectContaining({ roundSequence: 1, accountId: 1, inspectionMs: 8_000 }), expect.objectContaining({ roundSequence: 1, accountId: 2 }), expect.objectContaining({ roundSequence: 2, penalty: "+2" })] });
    // Trang công khai: không lộ mã phòng hay cờ chống gian lận.
    expect(JSON.stringify(history)).not.toContain(room.code);
    expect(JSON.stringify(history)).not.toContain("too_fast");
  });

  it.each(["history", "playerHistory"] as const)("preserves DNF, incomplete and valid scores in %s", async endpoint => {
    const accountId = endpoint === "history" ? 841 : 842;
    const cases = [
      { eventId: "333", format: "ao5" as const, penalties: ["none", "DNF", "none", "DNF", "none"] as const, expected: null },
      { eventId: "333", format: "ao5" as const, penalties: ["none", "DNF", "none", "none"] as const, expected: undefined },
      { eventId: "333", format: "ao5" as const, penalties: ["none", "none", "none", "none", "none"] as const, expected: 10_000 },
      { eventId: "333mbf", format: "best_of_3" as const, penalties: ["none"] as const, attempted: 4, solved: 2, score: 0, expected: 0 },
      { eventId: "333mbf", format: "best_of_3" as const, penalties: ["DNF"] as const, attempted: 5, solved: 1, score: -3, expected: null },
    ];
    const date = new Date("2026-08-28T10:00:00Z");
    const rooms = cases.map(({ eventId, format, penalties }, index) => ({
      ...room, id: 900 + index, code: `TEST${index + 1}X`, hostAccountId: accountId,
      eventId, format, status: "finished" as const, currentRound: penalties.length,
    }));
    vi.mocked(listFinishedCompetitionRoomsForAccount).mockResolvedValue(rooms.map(room => ({ room, joinedAt: date })));
    vi.mocked(listCompetitionMembersForRooms).mockResolvedValue(rooms.map(room => ({
      roomId: room.id, accountId, displayName: "History", avatarUrl: "", role: "player" as const, joinedAt: date, lastSeen: date,
    })));
    vi.mocked(listCompetitionResultsForRooms).mockResolvedValue(cases.flatMap((fixture, index) => fixture.penalties.map((penalty, roundIndex) => ({
      roomId: rooms[index].id, roundId: 9100 + index * 10 + roundIndex, roundSequence: roundIndex + 1,
      accountId, displayName: "History", avatarUrl: "", elapsedMs: 10_000, inspectionMs: 0, penalty,
      multiBlindAttempted: "attempted" in fixture ? fixture.attempted : null,
      multiBlindSolved: "solved" in fixture ? fixture.solved : null,
      multiBlindScore: "score" in fixture ? fixture.score : null,
      integrityFlags: null, submittedAt: date,
    }))));
    const caller = appRouter.createCaller({ ...ctx, cfopAccount: { ...ctx.cfopAccount!, id: accountId } });
    const history = endpoint === "history" ? await caller.competition.history() : await caller.competition.playerHistory({ accountId });
    expect(history).toHaveLength(cases.length);
    for (const [index, fixture] of cases.entries()) {
      const entry = history.find(item => item.room.id === rooms[index].id);
      expect(entry?.standings[0].score).toBe(fixture.expected);
      expect(entry?.myScore).toBe(fixture.expected);
    }
  });

  it("cho khán giả vào phòng nhưng cấm nộp kết quả", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(room);
    vi.mocked(findCompetitionMember).mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 6, roomId: room.id, accountId: 1, role: "spectator", joinedAt: new Date() });
    await expect(appRouter.createCaller(ctx).competition.spectate({ code: room.code })).resolves.toEqual({ code: room.code });
    expect(joinCompetitionRoom).toHaveBeenCalledWith(room.id, 1, "spectator", expect.any(Number));
    await expect(appRouter.createCaller(ctx).competition.submit({ code: room.code, roundId: 22, elapsedMs: 10_000, inspectionMs: 0, penalty: "none" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("chỉ chủ phòng và moderator thấy cờ kiểm tra kết quả", async () => {
    const flagged = { roundSequence: 1, roundId: 22, accountId: 2, displayName: "Guest", avatarUrl: "", elapsedMs: 1_000, inspectionMs: 0, penalty: "none" as const, multiBlindAttempted: null, multiBlindSolved: null, multiBlindScore: null, integrityFlags: "too_fast", submittedAt: new Date() };
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(room);
    vi.mocked(listCompetitionMembers).mockResolvedValue([{ accountId: 1, displayName: "Host", avatarUrl: "", role: "player", joinedAt: new Date(), lastSeen: new Date() }, { accountId: 2, displayName: "Guest", avatarUrl: "", role: "player", joinedAt: new Date(), lastSeen: new Date() }]);
    vi.mocked(getCompetitionActiveRound).mockResolvedValue(null);
    vi.mocked(listCompetitionResults).mockResolvedValue([flagged]);
    vi.mocked(listCompetitionMessages).mockResolvedValue([]);
    vi.mocked(listCompetitionModerationLogs).mockResolvedValue([]);
    vi.mocked(findCompetitionMember).mockResolvedValue({ id: 3, roomId: room.id, accountId: 1, role: "player", joinedAt: new Date(), lastSeen: new Date() });
    await expect(appRouter.createCaller(ctx).competition.state({ code: room.code })).resolves.toMatchObject({ integrityFlags: [expect.objectContaining({ accountId: 2, flags: ["too_fast"] })] });
    const guestCtx = { ...ctx, cfopAccount: { ...ctx.cfopAccount!, id: 2 } } as TrpcContext;
    vi.mocked(findCompetitionMember).mockResolvedValue({ id: 4, roomId: room.id, accountId: 2, role: "player", joinedAt: new Date(), lastSeen: new Date() });
    await expect(appRouter.createCaller(guestCtx).competition.state({ code: room.code })).resolves.toMatchObject({ integrityFlags: [] });
  });

  it("đếm spectator có heartbeat gần đây trong state phòng", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(room);
    vi.mocked(findCompetitionMember).mockResolvedValue({ id: 3, roomId: room.id, accountId: 1, role: "player", joinedAt: new Date(), lastSeen: new Date() });
    vi.mocked(listCompetitionMembers).mockResolvedValue([{ accountId: 1, displayName: "Host", avatarUrl: "", role: "player", joinedAt: new Date(), lastSeen: new Date() }, { accountId: 2, displayName: "Viewer", avatarUrl: "", role: "spectator", joinedAt: new Date(), lastSeen: new Date() }]);
    vi.mocked(getCompetitionActiveRound).mockResolvedValue(null);
    vi.mocked(listCompetitionResults).mockResolvedValue([]);
    vi.mocked(listCompetitionMessages).mockResolvedValue([]);
    vi.mocked(listCompetitionModerationLogs).mockResolvedValue([{ id: 31, action: "remove_spectator", reason: "Spam", createdAt: new Date(), actorAccountId: 1, actorDisplayName: "Host", targetAccountId: 3, targetDisplayName: "Viewer cũ" }]);
    await expect(appRouter.createCaller(ctx).competition.state({ code: room.code })).resolves.toMatchObject({ onlineSpectatorCount: 1, onlineSpectators: [expect.objectContaining({ displayName: "Viewer", role: "spectator" })] });
    await expect(appRouter.createCaller(ctx).competition.state({ code: room.code })).resolves.toMatchObject({ moderationLogs: [expect.objectContaining({ reason: "Spam", actorDisplayName: "Host" })] });
    expect(touchCompetitionMember).toHaveBeenCalledWith(room.id, 1);
  });

  it("trả tín hiệu riêng khi spectator đã bị loại để client hiển thị toast", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(room);
    vi.mocked(findCompetitionMember).mockResolvedValue({ id: 8, roomId: room.id, accountId: 1, role: "spectator", joinedAt: new Date(), lastSeen: new Date(), removedAt: new Date() });
    vi.mocked(findLatestCompetitionModerationLog).mockResolvedValue({ id: 12, roomId: room.id, actorAccountId: 2, targetAccountId: 1, action: "remove_spectator", reason: "Gây rối chat", createdAt: new Date() });
    await expect(appRouter.createCaller(ctx).competition.state({ code: room.code })).rejects.toMatchObject({ code: "FORBIDDEN", message: "Bạn đã bị quản trị viên loại khỏi phòng. Lý do: Gây rối chat" });
  });

  it("chỉ chủ phòng được xóa phòng chờ hoặc đã kết thúc", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(room);
    await expect(appRouter.createCaller(ctx).competition.delete({ code: room.code })).resolves.toEqual({ success: true });
    expect(deleteCompetitionRoom).toHaveBeenCalledWith(room.id);
  });

  it("chủ phòng cấp/gỡ moderator và moderator chỉ quản lý spectator", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(room);
    vi.mocked(findCompetitionMember).mockResolvedValueOnce({ id: 8, roomId: room.id, accountId: 2, role: "spectator", joinedAt: new Date(), lastSeen: new Date() });
    await expect(appRouter.createCaller(ctx).competition.grantModerator({ code: room.code, accountId: 2 })).resolves.toEqual({ success: true });
    expect(updateCompetitionMemberRole).toHaveBeenCalledWith(room.id, 2, "moderator");
    vi.mocked(findCompetitionMember).mockResolvedValueOnce({ id: 8, roomId: room.id, accountId: 2, role: "moderator", joinedAt: new Date(), lastSeen: new Date() });
    await expect(appRouter.createCaller(ctx).competition.revokeModerator({ code: room.code, accountId: 2 })).resolves.toEqual({ success: true });
    expect(updateCompetitionMemberRole).toHaveBeenCalledWith(room.id, 2, "spectator");
    vi.mocked(findCompetitionMember).mockResolvedValueOnce({ id: 3, roomId: room.id, accountId: 1, role: "player", joinedAt: new Date(), lastSeen: new Date() }).mockResolvedValueOnce({ id: 8, roomId: room.id, accountId: 2, role: "spectator", joinedAt: new Date(), lastSeen: new Date() });
    await expect(appRouter.createCaller(ctx).competition.removeSpectator({ code: room.code, accountId: 2, reason: "Spam liên tục trong phòng." })).resolves.toEqual({ success: true });
    expect(markCompetitionMemberRemoved).toHaveBeenCalledWith(room.id, 2);
    expect(createCompetitionModerationLog).toHaveBeenCalledWith({ roomId: room.id, actorAccountId: 1, targetAccountId: 2, reason: "Spam liên tục trong phòng." });
    expect(createCompetitionMessage).toHaveBeenCalledWith({ roomId: room.id, accountId: 1, content: "[system] Moderator đã loại một người xem khỏi phòng." });
  });

  it("trả bảng xếp hạng tuần từ điểm tổng hợp, không cần đăng nhập", async () => {
    vi.mocked(listFinishedCompetitionResultsBetween).mockResolvedValue([
      { roomId: 1, roomFormat: "best_of_3", accountId: 1, displayName: "Host", avatarUrl: "", elapsedMs: 10_000, penalty: "none", roundSequence: 1 },
      { roomId: 1, roomFormat: "best_of_3", accountId: 1, displayName: "Host", avatarUrl: "", elapsedMs: 11_000, penalty: "none", roundSequence: 2 },
      { roomId: 1, roomFormat: "best_of_3", accountId: 1, displayName: "Host", avatarUrl: "", elapsedMs: 12_000, penalty: "none", roundSequence: 3 },
      { roomId: 1, roomFormat: "best_of_3", accountId: 2, displayName: "Cuber", avatarUrl: "", elapsedMs: 13_000, penalty: "none", roundSequence: 1 },
      { roomId: 1, roomFormat: "best_of_3", accountId: 2, displayName: "Cuber", avatarUrl: "", elapsedMs: 14_000, penalty: "none", roundSequence: 2 },
      { roomId: 1, roomFormat: "best_of_3", accountId: 2, displayName: "Cuber", avatarUrl: "", elapsedMs: 15_000, penalty: "none", roundSequence: 3 },
    ]);
    const result = await appRouter.createCaller(ctx).competition.leaderboard({ period: "week" });
    const cachedResult = await appRouter.createCaller(ctx).competition.leaderboard({ period: "week" });
    expect(result.players[0]).toMatchObject({ rank: 1, accountId: 1, points: 10 });
    expect(cachedResult).toEqual(result);
    expect(listFinishedCompetitionResultsBetween).toHaveBeenCalledTimes(1);
  });

  it("vẫn trả dòng của người đang xem khi đứng ngoài 50 dòng đầu", async () => {
    // 51 phòng, mỗi phòng một người thắng khác nhau; người xem (id 1) chỉ về cuối ở một phòng.
    vi.mocked(listFinishedCompetitionResultsBetween).mockResolvedValue(Array.from({ length: 51 }, (_, i) => [
      { roomId: i + 1, roomFormat: "best_of_3" as const, accountId: 100 + i, displayName: `P${i}`, avatarUrl: "", elapsedMs: 9_000, penalty: "none" as const, roundSequence: 1 },
      { roomId: i + 1, roomFormat: "best_of_3" as const, accountId: 500 + i, displayName: `Q${i}`, avatarUrl: "", elapsedMs: 10_000, penalty: "none" as const, roundSequence: 1 },
      ...(i === 0 ? [{ roomId: 1, roomFormat: "best_of_3" as const, accountId: 1, displayName: "Host", avatarUrl: "", elapsedMs: 99_000, penalty: "none" as const, roundSequence: 1 }] : []),
    ]).flat());
    const result = await appRouter.createCaller(ctx).competition.leaderboard({ period: "week" });
    expect(result.players).toHaveLength(50);
    expect(result.players.some(player => player.accountId === 1)).toBe(false);
    expect(result.mine).toMatchObject({ accountId: 1 });
  });

  it("xếp hạng trong phòng Ao5 theo Ao5, không theo lượt giải cuối", async () => {
    const live = { ...room, status: "active" as const, currentRound: 5 };
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(live);
    vi.mocked(findCompetitionMember).mockResolvedValue({ id: 3, roomId: room.id, accountId: 1, role: "player", joinedAt: new Date(), lastSeen: new Date() });
    vi.mocked(listCompetitionMembers).mockResolvedValue([{ accountId: 1, displayName: "Host", avatarUrl: "", role: "player", joinedAt: new Date(), lastSeen: new Date() }, { accountId: 2, displayName: "Cuber", avatarUrl: "", role: "player", joinedAt: new Date(), lastSeen: new Date() }]);
    vi.mocked(getCompetitionActiveRound).mockResolvedValue(null);
    vi.mocked(listCompetitionMessages).mockResolvedValue([]);
    vi.mocked(listCompetitionModerationLogs).mockResolvedValue([]);
    const rows = (accountId: number, name: string, seconds: number[]) => seconds.map((value, index) => ({ roomId: room.id, roundSequence: index + 1, roundId: 100 + index, accountId, displayName: name, avatarUrl: "", elapsedMs: value * 1_000, inspectionMs: 0, penalty: "none" as const, integrityFlags: "", submittedAt: new Date() }));
    // Host: Ao5 12.00 nhưng lượt cuối 9.00. Cuber: Ao5 11.00 nhưng lượt cuối 13.00.
    vi.mocked(listCompetitionResults).mockResolvedValue([...rows(1, "Host", [12, 12, 12, 12, 9]), ...rows(2, "Cuber", [11, 11, 11, 11, 13])] as never);
    const state = await appRouter.createCaller(ctx).competition.state({ code: room.code });
    expect(state.standings.map((player) => player.accountId)).toEqual([2, 1]);
    expect(state.standings[0]).toMatchObject({ rank: 1, score: 11_000, best: 11_000, solves: 5 });
  });

  describe("Multiplayer (format free)", () => {
    const free = { ...room, format: "free" as const, status: "active" as const, currentRound: 3 };
    const member = (accountId: number, extra: Record<string, unknown> = {}) => ({ accountId, displayName: `P${accountId}`, avatarUrl: "", role: "player" as const, joinedAt: new Date(), lastSeen: new Date(), ...extra });
    const other = { ...ctx, cfopAccount: { ...ctx.cfopAccount, id: 2, displayName: "P2" } } as unknown as TrpcContext;

    it("tạo phòng Multiplayer và cho vào phòng đang chơi", async () => {
      vi.mocked(findCompetitionRoomByCode).mockResolvedValueOnce(null);
      vi.mocked(createCompetitionRoom).mockResolvedValue({ ...free, status: "waiting" });
      await expect(appRouter.createCaller(ctx).competition.create({ name: "Phòng tự do", maxPlayers: 12, format: "free", eventId: "333" })).resolves.toEqual({ code: room.code });
      expect(createCompetitionRoom).toHaveBeenCalledWith(expect.objectContaining({ format: "free", maxPlayers: 12 }));
      vi.mocked(findCompetitionRoomByCode).mockResolvedValue(free);
      vi.mocked(findCompetitionMember).mockResolvedValue(null);
      vi.mocked(listCompetitionMembers).mockResolvedValue([member(1)]);
      await expect(appRouter.createCaller(other).competition.join({ code: room.code })).resolves.toEqual({ code: room.code });
      expect(joinCompetitionRoom).toHaveBeenCalledWith(room.id, 2, "player", expect.any(Number));
      // Thể thức thường vẫn khoá phòng đã bắt đầu.
      vi.mocked(findCompetitionRoomByCode).mockResolvedValue({ ...room, status: "active" });
      vi.mocked(joinCompetitionRoom).mockResolvedValueOnce("started");
      await expect(appRouter.createCaller(other).competition.join({ code: room.code })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("không cho vào phòng Multiplayer đã kết thúc và không cho chủ phòng bấm hoàn tất", async () => {
      vi.mocked(findCompetitionRoomByCode).mockResolvedValue({ ...free, status: "finished" });
      vi.mocked(findCompetitionMember).mockResolvedValue(null);
      vi.mocked(joinCompetitionRoom).mockResolvedValueOnce("finished");
      await expect(appRouter.createCaller(other).competition.join({ code: room.code })).rejects.toMatchObject({ code: "BAD_REQUEST", message: "Phòng Multiplayer đã kết thúc vì không còn ai trong phòng." });
      vi.mocked(findCompetitionRoomByCode).mockResolvedValue(free);
      await expect(appRouter.createCaller(ctx).competition.finish({ code: room.code })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      expect(finishCompetitionRoom).not.toHaveBeenCalled();
    });

    it("chủ phòng rời đi thì quyền chủ phòng chuyển cho người chơi còn lại", async () => {
      vi.mocked(findCompetitionRoomByCode).mockResolvedValue(free);
      vi.mocked(findCompetitionMember).mockResolvedValue({ id: 3, roomId: room.id, accountId: 1, role: "player", joinedAt: new Date(), lastSeen: new Date() });
      vi.mocked(listCompetitionMembers).mockResolvedValue([member(2, { lastSeen: new Date(Date.now() - 5_000) }), member(3)]);
      await appRouter.createCaller(ctx).competition.leave({ code: room.code });
      expect(leaveCompetitionRoom).toHaveBeenCalledWith(room.id, 1);
      expect(setCompetitionRoomHost).toHaveBeenCalledWith(room.id, 3);
      expect(finishCompetitionRoom).not.toHaveBeenCalled();
    });

    it("người chơi cuối cùng rời đi thì phòng Multiplayer kết thúc", async () => {
      vi.mocked(findCompetitionRoomByCode).mockResolvedValue(free);
      vi.mocked(findCompetitionMember).mockResolvedValue({ id: 3, roomId: room.id, accountId: 1, role: "player", joinedAt: new Date(), lastSeen: new Date() });
      vi.mocked(listCompetitionMembers).mockResolvedValue([{ ...member(9), role: "spectator" as const }]);
      vi.mocked(getCompetitionActiveRound).mockResolvedValue({ id: 22, roomId: room.id, sequence: 3, scramble: "R", status: "active", startedAt: new Date(), completedAt: null });
      await appRouter.createCaller(ctx).competition.leave({ code: room.code });
      expect(finishCompetitionRound).toHaveBeenCalledWith(22);
      expect(finishCompetitionRoom).toHaveBeenCalledWith(room.id);
    });

    it("một người chơi cũng mở được scramble, vòng không bị giới hạn", async () => {
      vi.mocked(findCompetitionRoomByCode).mockResolvedValue({ ...free, currentRound: 40 });
      vi.mocked(listCompetitionMembers).mockResolvedValue([member(1)]);
      vi.mocked(getCompetitionActiveRound).mockResolvedValue(null);
      vi.mocked(startCompetitionRound).mockResolvedValue({ id: 99, roomId: room.id, sequence: 41, scramble: "R U R' U'", status: "active", startedAt: new Date(), completedAt: null });
      await expect(appRouter.createCaller(ctx).competition.startRound({ code: room.code })).resolves.toMatchObject({ sequence: 41 });
      expect(startCompetitionRound).toHaveBeenCalledWith(room.id, 41, "R U R' U'", undefined);
    });

    it("người chơi không phải chủ phòng chỉ mở scramble mới khi mọi người đang online đã nộp", async () => {
      vi.mocked(findCompetitionRoomByCode).mockResolvedValue(free);
      vi.mocked(listCompetitionMembers).mockResolvedValue([member(1), member(2)]);
      vi.mocked(getCompetitionActiveRound).mockResolvedValue({ id: 22, roomId: room.id, sequence: 3, scramble: "R", status: "active", startedAt: new Date(), completedAt: null });
      const submitted = (accountId: number) => ({ roundId: 22, accountId, elapsedMs: 12_000, penalty: "none" as const });
      vi.mocked(listCompetitionResults).mockResolvedValue([submitted(2)] as never);
      await expect(appRouter.createCaller(other).competition.startRound({ code: room.code })).rejects.toMatchObject({ code: "CONFLICT" });
      vi.mocked(listCompetitionResults).mockResolvedValue([submitted(1), submitted(2)] as never);
      vi.mocked(startCompetitionRound).mockResolvedValue({ id: 100, roomId: room.id, sequence: 4, scramble: "R", status: "active", startedAt: new Date(), completedAt: null });
      await expect(appRouter.createCaller(other).competition.startRound({ code: room.code })).resolves.toMatchObject({ sequence: 4 });
    });

    it("thể thức thường vẫn chỉ cho chủ phòng mở lượt mới", async () => {
      vi.mocked(findCompetitionRoomByCode).mockResolvedValue({ ...room, status: "active" });
      await expect(appRouter.createCaller(other).competition.startRound({ code: room.code })).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("state kết thúc phòng khi không còn ai có nhịp tim gần đây và trả canStartRound, roundLimit null", async () => {
      vi.mocked(findCompetitionRoomByCode).mockResolvedValue(free);
      vi.mocked(findCompetitionMember).mockResolvedValue({ id: 3, roomId: room.id, accountId: 1, role: "player", joinedAt: new Date(), lastSeen: new Date(0) });
      const stale = new Date(Date.now() - 10 * 60_000);
      vi.mocked(listCompetitionMembers).mockResolvedValue([member(1, { lastSeen: stale }), member(2, { lastSeen: stale })]);
      vi.mocked(getCompetitionActiveRound).mockResolvedValue(null);
      vi.mocked(listCompetitionResults).mockResolvedValue([]);
      vi.mocked(listCompetitionMessages).mockResolvedValue([]);
      vi.mocked(listCompetitionModerationLogs).mockResolvedValue([]);
      await expect(appRouter.createCaller(ctx).competition.state({ code: room.code })).resolves.toMatchObject({ roundLimit: null, room: { status: "finished" }, canStartRound: false });
      expect(finishCompetitionRoom).toHaveBeenCalledWith(room.id);
    });
  });
});

describe("khách trong phòng Multiplayer", () => {
  const token = "k".repeat(43);
  const free = { ...room, format: "free" as const };
  const guestCtx = () => ({ cfopAccount: null, req: { headers: { cookie: `cfop_room_guest=${token}` }, socket: { remoteAddress: "127.0.0.1" } }, res: { cookie: vi.fn() } }) as unknown as TrpcContext;
  const guestRow = { id: 5, roomId: room.id, tokenHash: "x", nickname: "Khách A", createdAt: new Date() };
  const membership = { id: 7, roomId: room.id, accountId: null, guestId: 5, role: "player" as const, joinedAt: new Date(), lastSeen: new Date(), removedAt: null };

  beforeEach(() => { vi.clearAllMocks(); });

  it("vào bằng biệt danh, được cấp cookie và không lộ mã cho web", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(free);
    vi.mocked(joinCompetitionRoomAsGuest).mockResolvedValue("joined");
    const context = guestCtx();
    await expect(appRouter.createCaller(context).competition.guestJoin({ code: room.code, nickname: "  Khách   A " })).resolves.toEqual({ code: room.code, guestToken: null });
    expect(joinCompetitionRoomAsGuest).toHaveBeenCalledWith(room.id, expect.stringMatching(/^[0-9a-f]{64}$/), "Khách A");
    expect(context.res.cookie).toHaveBeenCalledWith("cfop_room_guest", token, expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/api" }));
  });

  it.each([
    ["account", "UNAUTHORIZED"],
    ["closed", "FORBIDDEN"],
    ["removed", "FORBIDDEN"],
    ["full", "CONFLICT"],
    ["name_taken", "CONFLICT"],
    ["finished", "BAD_REQUEST"],
  ] as const)("từ chối khi máy chủ dữ liệu trả %s", async (outcome, code) => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(free);
    vi.mocked(joinCompetitionRoomAsGuest).mockResolvedValue(outcome);
    await expect(appRouter.createCaller(guestCtx()).competition.guestJoin({ code: room.code, nickname: "Khách A" })).rejects.toMatchObject({ code });
  });

  it("nộp kết quả và chat dưới số âm của mình", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue({ ...free, status: "active", currentRound: 1 });
    vi.mocked(findCompetitionGuest).mockResolvedValue(guestRow);
    vi.mocked(findCompetitionMember).mockResolvedValue(membership);
    vi.mocked(getCompetitionActiveRound).mockResolvedValue({ id: 81, roomId: room.id, sequence: 1, scramble: "R", status: "active", startedAt: new Date(Date.now() - 60_000), completedAt: null } as never);
    vi.mocked(findCompetitionResult).mockResolvedValue(null);
    vi.mocked(listCompetitionResults).mockResolvedValue([]);
    const caller = appRouter.createCaller(guestCtx());
    await caller.competition.submit({ code: room.code, roundId: 81, elapsedMs: 12_000, inspectionMs: 0, penalty: "none" });
    expect(submitCompetitionResult).toHaveBeenCalledWith(expect.objectContaining({ accountId: -5, roundId: 81 }));
    await caller.competition.sendMessage({ code: room.code, content: "chào" });
    expect(createCompetitionMessage).toHaveBeenCalledWith({ roomId: room.id, accountId: -5, content: "chào" });
  });

  it("phòng Thi đấu không nhận khách, và người không có mã thì phải đăng nhập", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(room);
    vi.mocked(findCompetitionGuest).mockResolvedValue(guestRow);
    await expect(appRouter.createCaller(guestCtx()).competition.state({ code: room.code })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(findCompetitionGuest).not.toHaveBeenCalled();
    const anonymous = { cfopAccount: null, req: { headers: {} }, res: {} } as unknown as TrpcContext;
    await expect(appRouter.createCaller(anonymous).competition.state({ code: room.code })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("khách không tạo được phòng", async () => {
    await expect(appRouter.createCaller(guestCtx()).competition.create({ name: "Phòng", format: "free" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("chỉ chủ phòng Multiplayer mời được người chơi ra", async () => {
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(free);
    vi.mocked(findCompetitionMember).mockResolvedValue(membership);
    await expect(appRouter.createCaller(ctx).competition.removePlayer({ code: room.code, accountId: -5 })).resolves.toEqual({ success: true });
    expect(markCompetitionMemberRemoved).toHaveBeenCalledWith(room.id, -5);
    await expect(appRouter.createCaller(ctx).competition.removePlayer({ code: room.code, accountId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    vi.mocked(findCompetitionRoomByCode).mockResolvedValue(room);
    await expect(appRouter.createCaller(ctx).competition.removePlayer({ code: room.code, accountId: 2 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
