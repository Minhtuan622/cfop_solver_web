import { beforeEach, describe, expect, it } from "vitest";
import { addSolveHistory, readSolveHistory, reassignSolveSession } from "./solveHistory";
import {
  DEFAULT_SESSION_ID,
  competitiveEntries,
  createSession,
  entrySessionId,
  filterBySession,
  mergeSessions,
  normalizeSessions,
  readSessions,
  removeSession,
  renameSession,
  sessionsForEvent,
} from "./solveSessions";

beforeEach(() => localStorage.clear());

const solve = (sessionId?: string, eventId: "333" | "222" = "333") =>
  addSolveHistory({ elapsedMs: 9000, inspectionMs: 0, input: "R U", inputKind: "scramble", moves: 0, eventId, ...(sessionId ? { sessionId } : {}) });

describe("phiên bấm giờ", () => {
  it("tạo, đổi tên và xoá phiên; phiên thuộc đúng event", () => {
    const a = createSession({ name: "  Buổi sáng  ", eventId: "333" });
    createSession({ name: "2x2", eventId: "222" });
    expect(a.name).toBe("Buổi sáng");
    expect(sessionsForEvent(readSessions(), "333").map(session => session.name)).toEqual(["Buổi sáng"]);
    renameSession(a.id, "Sáng thứ 2");
    expect(readSessions().find(session => session.id === a.id)?.name).toBe("Sáng thứ 2");
    renameSession(a.id, "   ");
    expect(readSessions().find(session => session.id === a.id)?.name).toBe("Sáng thứ 2");
    removeSession(a.id);
    expect(readSessions().some(session => session.id === a.id)).toBe(false);
  });

  it("lượt không có sessionId hoặc trỏ tới phiên đã xoá thuộc phiên Mặc định", () => {
    const a = createSession({ name: "A", eventId: "333" });
    const inA = solve(a.id);
    const loose = solve();
    expect(entrySessionId(inA, readSessions())).toBe(a.id);
    expect(entrySessionId(loose, readSessions())).toBe(DEFAULT_SESSION_ID);
    expect(filterBySession(readSolveHistory(), DEFAULT_SESSION_ID, readSessions()).map(entry => entry.id)).toEqual([loose.id]);
    removeSession(a.id);
    expect(entrySessionId(inA, readSessions())).toBe(DEFAULT_SESSION_ID);
  });

  it("chuyển lượt giải sang phiên khác khi gộp hoặc xoá mà không mất lượt nào", () => {
    const a = createSession({ name: "A", eventId: "333" });
    const b = createSession({ name: "B", eventId: "333" });
    solve(a.id);
    solve(a.id);
    reassignSolveSession(a.id, b.id);
    expect(readSolveHistory().filter(entry => entry.sessionId === b.id)).toHaveLength(2);
    reassignSolveSession(b.id, undefined);
    expect(readSolveHistory().every(entry => entry.sessionId === undefined)).toBe(true);
    expect(readSolveHistory()).toHaveLength(2);
  });

  it("phiên luyện không tính vào thống kê chính thức", () => {
    const practice = createSession({ name: "Luyện OLL", eventId: "333", kind: "practice" });
    const normal = createSession({ name: "Thường", eventId: "333" });
    solve(practice.id);
    const kept = [solve(normal.id), solve()];
    expect(competitiveEntries(readSolveHistory(), readSessions()).map(entry => entry.id).sort()).toEqual(kept.map(entry => entry.id).sort());
  });

  it("bỏ dữ liệu phiên hỏng và id trùng với Mặc định", () => {
    const parsed = normalizeSessions([
      { id: "x", name: "ok", eventId: "333", kind: "practice", createdAt: 1 },
      { id: "x", name: "trùng", eventId: "333", createdAt: 2 },
      { id: DEFAULT_SESSION_ID, name: "giả", eventId: "333", createdAt: 3 },
      { id: "y", name: "   ", eventId: "333", createdAt: 4 },
      "rác",
    ]);
    expect(parsed.map(session => session.id)).toEqual(["x"]);
    expect(parsed[0].kind).toBe("practice");
  });

  it("gộp giữa thiết bị: tombstone thắng, còn lại ưu tiên bên mới hơn", () => {
    const base = { eventId: "333" as const, kind: "normal" as const, createdAt: 1 };
    const merged = mergeSessions(
      [{ ...base, id: "a", name: "A local" }, { ...base, id: "b", name: "B", deletedAt: 50 }],
      [{ ...base, id: "a", name: "A remote" }, { ...base, id: "b", name: "B" }, { ...base, id: "c", name: "C" }],
      true,
    );
    expect(merged.find(session => session.id === "a")?.name).toBe("A local");
    expect(merged.find(session => session.id === "b")?.deletedAt).toBe(50);
    expect(merged.some(session => session.id === "c")).toBe(true);
  });
});
