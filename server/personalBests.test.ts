import { describe, expect, it } from "vitest";
import { computeBests, mergeBestMark, timerEntryIds } from "../shared/personalBests";

const noFloor = () => false;
let clock = 0;
function solve(id: string, elapsedMs: number, extra: Record<string, unknown> = {}) {
  clock += 1000;
  return { id, createdAt: clock, elapsedMs, penalty: "none", eventId: "333", ...extra };
}

describe("computeBests", () => {
  it("finds the best single and the best ao5 per event", () => {
    const timer = [
      solve("a", 12000), solve("b", 11000), solve("c", 10000, { penalty: "+2" }),
      solve("d", 13000), solve("e", 9000), solve("f", 15000, { penalty: "DNF" }),
      solve("g", 8000, { eventId: "222" }),
    ];
    const bests = computeBests(timer, noFloor);
    expect(bests.get("333")?.single).toEqual({ ms: 9000, sourceIds: ["e"] });
    // a..e: 12, 11, 12 (+2), 13, 9 → bỏ 9 và 13 → (12+11+12)/3
    expect(bests.get("333")?.average).toEqual({ ms: 11670, sourceIds: ["a", "b", "c", "d", "e"] });
    expect(bests.get("222")).toEqual({ single: { ms: 8000, sourceIds: ["g"] }, average: null });
  });

  it("treats two DNFs as a DNF average and ignores deleted, FMC, MBLD and too-fast solves", () => {
    const timer = [
      solve("a", 10000, { penalty: "DNF" }), solve("b", 10000, { penalty: "DNF" }),
      solve("c", 10000), solve("d", 10000), solve("e", 10000),
      solve("x", 100, { deletedAt: 5 }), solve("y", 30000, { eventId: "333fm", fmc: { timeUsedMs: 1, notes: "" } }),
      solve("z", 600),
    ];
    const bests = computeBests(timer, (_event, ms) => ms < 1000);
    expect(bests.get("333")?.average).toBeNull();
    expect(bests.get("333")?.single?.ms).toBe(10000);
    expect(bests.has("333fm")).toBe(false);
  });

  it("counts entries without an event as 3x3", () => {
    const bests = computeBests([{ id: "a", createdAt: 1, elapsedMs: 9000, penalty: "none" }], noFloor);
    expect(bests.get("333")?.single?.ms).toBe(9000);
  });
});

describe("mergeBestMark", () => {
  const stored = { ms: 8000, sourceIds: ["old"] };
  it("keeps an old record whose solves rolled off the history", () => {
    const ids = timerEntryIds([solve("new", 9000)]);
    expect(mergeBestMark(stored, { ms: 9000, sourceIds: ["new"] }, ids)).toBe(stored);
  });
  it("drops an old record whose solve was deleted", () => {
    const ids = timerEntryIds([solve("old", 8000, { deletedAt: 9 }), solve("new", 9000)]);
    expect(mergeBestMark(stored, { ms: 9000, sourceIds: ["new"] }, ids)).toEqual({ ms: 9000, sourceIds: ["new"] });
  });
  it("follows an edit while the solve is still in the history", () => {
    const ids = timerEntryIds([solve("old", 8000, { penalty: "DNF" })]);
    expect(mergeBestMark(stored, null, ids)).toBeNull();
  });
});

describe("lượt trong phiên luyện thuật toán", () => {
  it("A09: loại lượt trong phiên luyện thiếu metadata hoặc vừa bị xoá trên thiết bị khác", () => {
    const timer = [solve("full", 15000), solve("new-drill", 6000, { sessionId: "practice:unassigned" }), solve("prefix-drill", 5000, { sessionId: "practice:remote" }), solve("legacy-drill", 4000, { sessionId: "old-drill" })];
    expect(computeBests(timer, noFloor, [{ id: "old-drill", kind: "practice", deletedAt: 99 }]).get("333")?.single?.ms).toBe(15000);
  });

  it("không thành kỷ lục, kể cả khi kỷ lục cũ đã lưu từ lượt đó", () => {
    const timer = [
      { id: "full", createdAt: 1, elapsedMs: 15_000, penalty: "none" },
      { id: "oll", createdAt: 2, elapsedMs: 3_000, penalty: "none", sessionId: "drill" },
      { id: "normal", createdAt: 3, elapsedMs: 16_000, penalty: "none", sessionId: "home" },
    ];
    const sessions = [{ id: "drill", kind: "practice" }, { id: "home", kind: "normal" }];
    const computed = computeBests(timer, () => false, sessions).get("333")!.single;
    expect(computed).toEqual({ ms: 15_000, sourceIds: ["full"] });
    expect(mergeBestMark({ ms: 3_000, sourceIds: ["oll"] }, computed, timerEntryIds(timer))).toEqual(computed);
  });
});
