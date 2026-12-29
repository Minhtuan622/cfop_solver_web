// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addRelayResult,
  customRelayId,
  relaySet,
  RELAY_SETS,
  deleteRelayResult,
  isRelayRecord,
  parseRelayId,
  readPendingRelay,
  readRelayResults,
  relayStats,
  restoreRelayResult,
  retryRelaySave,
  setRelayPenalty,
  writePendingRelay,
  type RelayResult,
} from "./relay";

const result = (id: string, elapsedMs: number, extra: Partial<RelayResult> = {}): RelayResult => ({
  id,
  relayId: "relay-2-4",
  elapsedMs,
  penalty: "none",
  scrambles: ["R U", "F R", "Uw F"],
  createdAt: Number(id),
  ...extra,
});

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe("relay", () => {
  it("keeps results apart from the single-event history", () => {
    addRelayResult(result("1", 90_000));
    expect(readRelayResults()).toHaveLength(1);
    expect(localStorage.getItem("cfop-solve-history-v1")).toBeNull();
  });

  it("lists newest first and survives delete, undo and penalties", () => {
    addRelayResult(result("1", 90_000));
    addRelayResult(result("2", 80_000));
    expect(readRelayResults().map(item => item.id)).toEqual(["2", "1"]);
    const [latest] = readRelayResults();
    expect(deleteRelayResult(latest.id).map(item => item.id)).toEqual(["1"]);
    expect(restoreRelayResult(latest).map(item => item.id)).toEqual(["2", "1"]);
    expect(setRelayPenalty("2", "DNF")[0].penalty).toBe("DNF");
  });

  it("computes best and ao5 with +2 and DNF", () => {
    expect(relayStats([])).toEqual({ best: undefined, ao5: undefined, count: 0 });
    const five = [result("5", 100_000), result("4", 80_000, { penalty: "+2" }), result("3", 90_000), result("2", 70_000, { penalty: "DNF" }), result("1", 95_000)];
    expect(relayStats(five)).toEqual({ best: 82_000, ao5: 95_000, count: 5 });
  });

  it("counts a record only against earlier results of the same set", () => {
    const previous = [result("1", 90_000), result("2", 60_000, { relayId: "relay-2-5" })];
    expect(isRelayRecord(previous, result("3", 85_000))).toBe(true);
    expect(isRelayRecord(previous, result("3", 95_000))).toBe(false);
    expect(isRelayRecord([], result("3", 85_000))).toBe(false);
  });

  it("ignores broken stored data and unknown sets", () => {
    localStorage.setItem("cfop-relay-results-v1", JSON.stringify([{ id: "x" }, result("1", 1000)]));
    expect(readRelayResults()).toHaveLength(1);
    expect(parseRelayId("333")).toBeNull();
    expect(parseRelayId("relay-2-7")).toBe("relay-2-7");
  });

  it("builds custom sets in a fixed order with at least two puzzles", () => {
    // FMC không ghép được nên chỉ còn một khối: chưa thành bộ.
    expect(customRelayId(["pyram", "333fm"])).toBeNull();
    expect(customRelayId(["pyram", "222"])).toBe("relay-custom:222,pyram");
    expect(parseRelayId("relay-custom:222,pyram")).toBe("relay-custom:222,pyram");
    expect(parseRelayId("relay-custom:pyram,222")).toBeNull();
    expect(parseRelayId("relay-custom:222")).toBeNull();
    expect(relaySet("relay-custom:222,pyram").events).toEqual(["222", "pyram"]);
  });

  it("offers every WCA speedsolving event in Guildford", () => {
    const guildford = RELAY_SETS.find(set => set.id === "relay-guildford");
    expect(guildford?.events).toHaveLength(13);
  });

  it("keeps the pending scrambles only for the same set", () => {
    writePendingRelay({ relayId: "relay-2-4", scrambles: ["a", "b", "c"] });
    expect(readPendingRelay("relay-2-4")).toEqual(["a", "b", "c"]);
    expect(readPendingRelay("relay-2-5")).toBeNull();
  });
});

describe("relay khi bộ nhớ trình duyệt đầy", () => {
  it("giữ mọi lượt chưa lưu khi giải tiếp, thử lại thì ghi đủ", () => {
    localStorage.clear();
    const blocked = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    expect(addRelayResult(result("a", 60_000, { createdAt: 1 })).saved).toBe(false);
    expect(addRelayResult(result("b", 61_000, { createdAt: 2 })).results.map(item => item.id)).toEqual(["b", "a"]);
    expect(setRelayPenalty("a", "+2").map(item => item.penalty)).toEqual(["none", "+2"]);
    expect(retryRelaySave()).toBe(false);
    blocked.mockRestore();
    expect(retryRelaySave()).toBe(true);
    expect((JSON.parse(localStorage.getItem("cfop-relay-results-v1")!) as RelayResult[]).map(item => item.id)).toEqual(["b", "a"]);
  });
});
