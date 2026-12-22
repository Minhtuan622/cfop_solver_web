// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { createCfopCloudState, keepTrimmedEntries, mergeCfopCloudStates } from "./cloudSync";
import { addSolveHistory, readSolveHistory, updateSolveHistory } from "./solveHistory";
import { createSession, mergeSessions, readStoredSessions, renameSession } from "./solveSessions";

const solve = () => addSolveHistory({ elapsedMs: 12_000, inspectionMs: 0, input: "R", inputKind: "scramble", moves: 1 });

describe("gộp chỉnh sửa giữa hai máy", () => {
  beforeEach(() => localStorage.clear());

  it("máy còn bản cũ nhưng đổi dữ liệu sau không ghi đè phạt đã sửa", () => {
    solve();
    const stale = createCfopCloudState();
    updateSolveHistory(readSolveHistory()[0]!.id, { penalty: "DNF" });
    const edited = createCfopCloudState();
    const staleButNewer = { ...stale, capturedAt: edited.capturedAt + 60_000 };
    for (const [local, remote] of [[staleButNewer, edited], [edited, staleButNewer]] as const) {
      expect(mergeCfopCloudStates(local, remote).timer[0]!.penalty).toBe("DNF");
    }
  });

  it("tên phiên đã đổi không bị bản cũ ghi đè", () => {
    const session = createSession({ name: "Cũ", eventId: "333" });
    const stale = readStoredSessions();
    renameSession(session.id, "Mới");
    const edited = readStoredSessions();
    expect(mergeSessions(stale, edited, true)[0]!.name).toBe("Mới");
    expect(mergeSessions(edited, stale, false)[0]!.name).toBe("Mới");
  });

  it("lượt bị bỏ khỏi máy vì đầy bộ nhớ vẫn được gửi lên lại", () => {
    solve();
    solve();
    const uploaded = createCfopCloudState().timer;
    expect(keepTrimmedEntries(uploaded.slice(0, 1), uploaded)).toHaveLength(2);
    expect(keepTrimmedEntries([{ ...uploaded[0]!, deletedAt: 1 }], uploaded).filter(entry => !entry.deletedAt)).toHaveLength(1);
  });
});
