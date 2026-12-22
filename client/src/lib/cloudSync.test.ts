import { beforeEach, describe, expect, it } from "vitest";
import {
  applyCfopCloudState,
  createCfopCloudState,
  MAX_CLOUD_TIMER_ENTRIES,
  cloudUploadState,
  MAX_CLOUD_MOVE_TRACES,
  MAX_CLOUD_TIMER_TOMBSTONES,
  mergeCfopCloudStates,
  parseCfopCloudState,
} from "@/lib/cloudSync";
import {
  deleteSolveHistory,
  readSolveHistory,
  type SolveHistoryEntry,
} from "@/lib/solveHistory";
import { writeStoredValue } from "@/lib/browserStorage";

function makeEntry(id: string, createdAt: number, deletedAt?: number): SolveHistoryEntry {
  return {
    id,
    createdAt,
    elapsedMs: 10_000,
    inspectionMs: 15_000,
    input: "R U R' U'",
    inputKind: "scramble",
    moves: 7,
    penalty: "none",
    solution: "R U R' U'",
    note: "",
    tags: [],
    phaseSplits: [],
    ...(deletedAt !== undefined ? { deletedAt } : {}),
  };
}

describe("B3: cloud sync tombstones and merge", () => {
  beforeEach(() => {
    localStorage.removeItem("cfop-solve-history-v1");
  });
  it("parseCfopCloudState vẫn đọc được bản schemaVersion 1 (payload cũ dùng `version`)", () => {
    const v1 = {
      schema: "cfop-account-cloud-state",
      version: 1,
      capturedAt: Date.now(),
      timer: [],
      lastLayer: { study: { records: {}, dailyGoal: 0 }, masteredCaseKeys: [] },
      bldProfile: { preferredAlgorithms: {}, memoRecords: {}, pairCards: {}, drillAttempts: [], reviewDays: [], audioEnabled: true, dailyGoal: 0 },
      bldLearningPath: { orientationDone: false, formulaDone: false, memoDone: false, sightedDone: false, selfCheckDone: false, reviewDone: false, lastStage: 0 },
    };
    const parsed = parseCfopCloudState(v1);
    expect(parsed).not.toBeNull();
    expect(parsed?.schemaVersion).toBe(1);
  });

  it("createCfopCloudState tạo bản schemaVersion 2", () => {
    const state = createCfopCloudState();
    expect(state.schemaVersion).toBe(2);
    expect(state.twoByTwo).toBeDefined();
    expect(state.pyraminx).toBeDefined();
    expect(state.skewb).toBeDefined();
    expect(state.roux).toBeDefined();
    expect(state.sq1).toBeDefined();
    expect(state.parity).toBeDefined();
    expect(state.l2e).toBeDefined();
    expect(state.l3t).toBeDefined();
    expect(state.l3t2).toBeDefined();
  });

  it("parseCfopCloudState đọc được payload có twoByTwo và merge giữ 2×2 records", () => {
    const local = createCfopCloudState();
    local.twoByTwo = {
      study: {
        records: {
          "cll:CLL-AS-1": {
            key: "cll:CLL-AS-1",
            family: "cll",
            group: "AS",
            id: "CLL-AS-1",
            attempts: 5,
            lapses: 1,
            averageMs: 12_000,
            lastMs: 10_000,
            intervalDays: 4,
            dueAt: Date.now() + 200_000,
            lastReviewedAt: Date.now() - 1000,
            lastGrade: "good",
          },
        },
        dailyGoal: 10,
      },
      masteredCaseKeys: ["cll:CLL-AS-1"],
    };
    const remote = createCfopCloudState();
    remote.twoByTwo = { study: { records: {}, dailyGoal: 10 }, masteredCaseKeys: [] };

    const merged = mergeCfopCloudStates(local, remote);
    expect(merged.twoByTwo?.study.records["cll:CLL-AS-1"]?.attempts).toBe(5);
    expect(merged.twoByTwo?.masteredCaseKeys).toContain("cll:CLL-AS-1");

    const parsed = parseCfopCloudState(JSON.parse(JSON.stringify(merged)));
    expect(parsed?.twoByTwo?.study.records["cll:CLL-AS-1"]?.intervalDays).toBe(4);
  });

  it("merge giữ pyraminx/skewb records và masteredCaseKeys", () => {
    const recordFor = <F extends string>(family: F, id: string, intervalDays: number) => ({
      key: `${family}:${id}`,
      family,
      group: "X",
      id,
      attempts: 3,
      lapses: 0,
      averageMs: 9_000,
      lastMs: 8_000,
      intervalDays,
      dueAt: Date.now() + 200_000,
      lastReviewedAt: Date.now() - 1_000,
      lastGrade: "good" as const,
    });
    const local = createCfopCloudState();
    local.pyraminx = {
      study: {
        records: { "l4e:L4E-DES-1": recordFor("l4e", "L4E-DES-1", 3) },
        dailyGoal: 10,
      },
      masteredCaseKeys: ["l4e:L4E-DES-1"],
    };
    local.skewb = {
      study: {
        records: { "sarah-intermediate:SI-Sledgehammer": recordFor("sarah-intermediate", "SI-Sledgehammer", 2) },
        dailyGoal: 10,
      },
      masteredCaseKeys: ["sarah-intermediate:SI-Sledgehammer"],
    };
    const remote = createCfopCloudState();
    remote.pyraminx = { study: { records: {}, dailyGoal: 10 }, masteredCaseKeys: [] };
    remote.skewb = { study: { records: {}, dailyGoal: 10 }, masteredCaseKeys: [] };

    const merged = mergeCfopCloudStates(local, remote);
    expect(merged.pyraminx?.study.records["l4e:L4E-DES-1"]?.attempts).toBe(3);
    expect(merged.pyraminx?.masteredCaseKeys).toContain("l4e:L4E-DES-1");
    expect(merged.skewb?.study.records["sarah-intermediate:SI-Sledgehammer"]?.attempts).toBe(3);
    expect(merged.skewb?.masteredCaseKeys).toContain("sarah-intermediate:SI-Sledgehammer");

    const parsed = parseCfopCloudState(JSON.parse(JSON.stringify(merged)));
    expect(parsed?.pyraminx?.study.records["l4e:L4E-DES-1"]?.intervalDays).toBe(3);
    expect(parsed?.skewb?.study.records["sarah-intermediate:SI-Sledgehammer"]?.intervalDays).toBe(2);
  });

  it("merge giữ sq1/parity/l2e/l3t/l3t2 records và masteredCaseKeys", () => {
    const recordFor = <F extends string>(family: F, id: string, intervalDays: number) => ({
      key: `${family}:${id}`,
      family,
      group: "L2E",
      id,
      attempts: 4,
      lapses: 0,
      averageMs: 15_000,
      lastMs: 14_000,
      intervalDays,
      dueAt: Date.now() + 200_000,
      lastReviewedAt: Date.now() - 1_000,
      lastGrade: "good" as const,
    });
    const local = createCfopCloudState();
    local.sq1 = {
      study: {
        records: { "cs:Kite-Kite": recordFor("cs", "Kite-Kite", 5) },
        dailyGoal: 10,
      },
      masteredCaseKeys: ["cs:Kite-Kite"],
    };
    local.parity = {
      study: {
        records: { "pll-parity:OPP-Parity": recordFor("pll-parity", "OPP-Parity", 6) },
        dailyGoal: 10,
      },
      masteredCaseKeys: ["pll-parity:OPP-Parity"],
    };
    local.l2e = {
      study: {
        records: { "l2e:L2E-1": recordFor("l2e", "L2E-1", 7) },
        dailyGoal: 10,
      },
      masteredCaseKeys: ["l2e:L2E-1"],
    };
    local.l3t = {
      study: {
        records: { "l3t:TL-1": recordFor("l3t", "TL-1", 8) },
        dailyGoal: 10,
      },
      masteredCaseKeys: ["l3t:TL-1"],
    };
    local.l3t2 = {
      study: {
        records: { "l3t2:TCP-A1": recordFor("l3t2", "TCP-A1", 9) },
        dailyGoal: 10,
      },
      masteredCaseKeys: ["l3t2:TCP-A1"],
    };
    const remote = createCfopCloudState();
    remote.sq1 = { study: { records: {}, dailyGoal: 10 }, masteredCaseKeys: [] };
    remote.parity = { study: { records: {}, dailyGoal: 10 }, masteredCaseKeys: [] };
    remote.l2e = { study: { records: {}, dailyGoal: 10 }, masteredCaseKeys: [] };
    remote.l3t = { study: { records: {}, dailyGoal: 10 }, masteredCaseKeys: [] };
    remote.l3t2 = { study: { records: {}, dailyGoal: 10 }, masteredCaseKeys: [] };

    const merged = mergeCfopCloudStates(local, remote);
    expect(merged.sq1?.study.records["cs:Kite-Kite"]?.attempts).toBe(4);
    expect(merged.sq1?.masteredCaseKeys).toContain("cs:Kite-Kite");
    expect(merged.parity?.study.records["pll-parity:OPP-Parity"]?.attempts).toBe(4);
    expect(merged.parity?.masteredCaseKeys).toContain("pll-parity:OPP-Parity");
    expect(merged.l2e?.study.records["l2e:L2E-1"]?.attempts).toBe(4);
    expect(merged.l2e?.masteredCaseKeys).toContain("l2e:L2E-1");
    expect(merged.l3t?.study.records["l3t:TL-1"]?.attempts).toBe(4);
    expect(merged.l3t?.masteredCaseKeys).toContain("l3t:TL-1");
    expect(merged.l3t2?.study.records["l3t2:TCP-A1"]?.attempts).toBe(4);
    expect(merged.l3t2?.masteredCaseKeys).toContain("l3t2:TCP-A1");

    const parsed = parseCfopCloudState(JSON.parse(JSON.stringify(merged)));
    expect(parsed?.sq1?.study.records["cs:Kite-Kite"]?.intervalDays).toBe(5);
    expect(parsed?.parity?.study.records["pll-parity:OPP-Parity"]?.intervalDays).toBe(6);
    expect(parsed?.l2e?.study.records["l2e:L2E-1"]?.intervalDays).toBe(7);
    expect(parsed?.l3t?.study.records["l3t:TL-1"]?.intervalDays).toBe(8);
    expect(parsed?.l3t2?.study.records["l3t2:TCP-A1"]?.intervalDays).toBe(9);
  });

  it("phiên bấm giờ đi theo payload cloud: gộp hai máy, tombstone thắng, payload cũ không có sessions vẫn hợp lệ", () => {
    const base = { eventId: "333" as const, kind: "normal" as const, createdAt: 1 };
    const local = { ...createCfopCloudState(), sessions: [{ ...base, id: "a", name: "A" }, { ...base, id: "gone", name: "Cũ", deletedAt: 9 }] };
    const remote = { ...createCfopCloudState(), sessions: [{ ...base, id: "gone", name: "Cũ" }, { ...base, id: "b", name: "B", kind: "practice" as const }] };
    const merged = mergeCfopCloudStates(local, remote);
    expect(merged.sessions?.map(session => session.id).sort()).toEqual(["a", "b", "gone"]);
    expect(merged.sessions?.find(session => session.id === "gone")?.deletedAt).toBe(9);
    applyCfopCloudState(merged);
    expect(createCfopCloudState().sessions?.some(session => session.id === "b" && session.kind === "practice")).toBe(true);
    const legacy = { ...createCfopCloudState() } as Record<string, unknown>;
    delete legacy.sessions;
    const parsed = parseCfopCloudState(legacy);
    expect(parsed).not.toBeNull();
    expect(mergeCfopCloudStates(createCfopCloudState(), parsed).sessions).toBeDefined();
  });

  it("payload cũ không có twoByTwo vẫn hợp lệ và merge giữ nguyên", () => {
    const local = createCfopCloudState();
    const parsed = parseCfopCloudState({
      schema: "cfop-account-cloud-state",
      version: 2,
      capturedAt: Date.now(),
      schemaVersion: 2,
      timer: [],
      lastLayer: { study: { records: {}, dailyGoal: 0 }, masteredCaseKeys: [] },
      bldProfile: { preferredAlgorithms: {}, memoRecords: {}, pairCards: {}, drillAttempts: [], reviewDays: [], audioEnabled: true, dailyGoal: 0 },
      bldLearningPath: { orientationDone: false, formulaDone: false, memoDone: false, sightedDone: false, selfCheckDone: false, reviewDone: false, lastStage: 0 },
    });
    expect(parsed).not.toBeNull();
    expect(parsed?.twoByTwo).toBeUndefined();
    expect(local.twoByTwo).toBeDefined();
  });

  it("xóa cục bộ rồi gộp với bản từ xa cũ giữ kết quả đã xóa (tombstone)", () => {
    const now = Date.now();
    writeStoredValue(
      "cfop-solve-history-v1",
      JSON.stringify([makeEntry("solve-to-delete", now - 1000)]),
    );
    expect(readSolveHistory().some((e) => e.id === "solve-to-delete")).toBe(true);

    deleteSolveHistory("solve-to-delete");
    expect(readSolveHistory().some((e) => e.id === "solve-to-delete")).toBe(false);

    const raw = JSON.parse(localStorage.getItem("cfop-solve-history-v1") || "[]") as SolveHistoryEntry[];
    const tombstoned = raw.find((e) => e.id === "solve-to-delete");
    expect(tombstoned?.deletedAt).toBeDefined();

    const remoteState = createCfopCloudState();
    remoteState.timer = [];

    const localWithTombstone = createCfopCloudState();
    localWithTombstone.timer = [tombstoned!];
    const merged = mergeCfopCloudStates(localWithTombstone, remoteState);

    const deletedEntry = merged.timer.find((e) => e.id === "solve-to-delete");
    expect(deletedEntry?.deletedAt).toBeDefined();
  });

  it("hai thiết bị ghi xen kẽ không mất dữ liệu (interleaved writes)", () => {
    const base = Date.now() - 100_000;
    const localEntries = [makeEntry("local-1", base + 1000), makeEntry("local-2", base + 2000)];
    const remoteEntries = [makeEntry("remote-1", base + 1500), makeEntry("remote-2", base + 2500)];

    const local = createCfopCloudState();
    local.timer = localEntries;
    const remote = createCfopCloudState();
    remote.timer = remoteEntries;

    const merged = mergeCfopCloudStates(local, remote);

    const ids = new Set(merged.timer.map((e) => e.id));
    expect(ids.has("local-1")).toBe(true);
    expect(ids.has("local-2")).toBe(true);
    expect(ids.has("remote-1")).toBe(true);
    expect(ids.has("remote-2")).toBe(true);
    expect(merged.timer.length).toBe(4);
  });

  it("mergeTimer không vượt quá MAX_CLOUD_TIMER_ENTRIES", () => {
    const many = Array.from({ length: MAX_CLOUD_TIMER_ENTRIES + 100 }, (_, i) =>
      makeEntry(`bulk-${i}`, Date.now() - i),
    );
    const local = createCfopCloudState();
    local.timer = many;
    const remote = createCfopCloudState();
    remote.timer = [];
    const merged = mergeCfopCloudStates(local, remote);
    expect(merged.timer.length).toBe(MAX_CLOUD_TIMER_ENTRIES);
  });

  it("MAX_CLOUD_TIMER_ENTRIES có giá trị 10.000", () => {
    expect(MAX_CLOUD_TIMER_ENTRIES).toBe(10_000);
  });

  it("gửi tombstone kèm bản đồng bộ để máy khác cũng xoá theo", () => {
    const now = Date.now();
    writeStoredValue(
      "cfop-solve-history-v1",
      JSON.stringify([makeEntry("keep", now - 1000), makeEntry("gone", now - 2000)]),
    );
    deleteSolveHistory("gone");
    const local = createCfopCloudState();
    expect(local.timer.map(entry => entry.id).sort()).toEqual(["gone", "keep"]);
    expect(local.timer.find(entry => entry.id === "gone")?.deletedAt).toBeGreaterThan(0);

    localStorage.removeItem("cfop-solve-history-v1");
    const otherDevice = createCfopCloudState();
    otherDevice.timer = [makeEntry("keep", now - 1000), makeEntry("gone", now - 2000)];
    applyCfopCloudState(mergeCfopCloudStates(otherDevice, local));
    expect(readSolveHistory().map(entry => entry.id)).toEqual(["keep"]);
  });

  it("gộp giữ tối đa 10.000 lượt đang hiển thị cộng tối đa 100 tombstone", () => {
    const now = Date.now();
    const live = Array.from({ length: MAX_CLOUD_TIMER_ENTRIES + 20 }, (_, i) => makeEntry(`live-${i}`, now - i));
    const dead = Array.from({ length: MAX_CLOUD_TIMER_TOMBSTONES + 20 }, (_, i) => makeEntry(`dead-${i}`, now - 10_000 - i, now - i));
    const local = createCfopCloudState();
    local.timer = [...live, ...dead];
    const remote = createCfopCloudState();
    remote.timer = [];
    const merged = mergeCfopCloudStates(local, remote);
    expect(merged.timer.filter(entry => !entry.deletedAt)).toHaveLength(MAX_CLOUD_TIMER_ENTRIES);
    expect(merged.timer.filter(entry => entry.deletedAt)).toHaveLength(MAX_CLOUD_TIMER_TOMBSTONES);
    expect(merged.timer.some(entry => entry.id === "live-0")).toBe(true);
    expect(merged.timer.some(entry => entry.id === "dead-0")).toBe(true);
    expect(merged.timer.some(entry => entry.id === `dead-${MAX_CLOUD_TIMER_TOMBSTONES + 19}`)).toBe(false);
  });

  it("chỉ giữ nhịp từng nước cho các solve gần nhất khi đồng bộ", () => {
    const total = MAX_CLOUD_MOVE_TRACES + 25;
    const entries = Array.from({ length: total }, (_, index) => ({
      ...makeEntry(`s${index}`, 1_000 + index),
      moveTimes: [0, 100, 200, 300],
      solution: "R U R' U'",
    }));
    writeStoredValue("cfop-solve-history-v1", JSON.stringify(entries));
    const local = createCfopCloudState();
    expect(local.timer.filter(entry => entry.moveTimes)).toHaveLength(total);
    const state = cloudUploadState(local);
    const withTrace = state.timer.filter(entry => entry.moveTimes);
    expect(withTrace).toHaveLength(MAX_CLOUD_MOVE_TRACES);
    expect(withTrace.every(entry => entry.createdAt >= 1_000 + 25)).toBe(true);
    expect(state.timer).toHaveLength(total);
  });

  it("gộp với bản trên mây đã bỏ vết từng nước vẫn giữ vết ở máy này", () => {
    const local = createCfopCloudState();
    local.capturedAt = 1;
    local.timer = [{ ...makeEntry("traced", 5_000), moveTimes: [0, 100, 200, 300], solution: "R U R' U'" }];
    const remote = createCfopCloudState();
    remote.capturedAt = 2;
    remote.timer = [{ ...makeEntry("traced", 5_000), solution: "R U R' U'" }];
    expect(mergeCfopCloudStates(local, remote).timer[0].moveTimes).toEqual([0, 100, 200, 300]);
  });

  it("bản gửi lên bỏ bớt lượt cũ nhất khi quá trần kích thước, còn máy này giữ đủ", () => {
    const now = Date.now();
    const entries = Array.from({ length: 300 }, (_, index) => makeEntry(`big-${index}`, now - index));
    const local = createCfopCloudState();
    local.timer = [...entries, makeEntry("gone", now - 10_000, now)];
    const small = JSON.stringify({ ...local, timer: [] }).length + 20_000;
    const upload = cloudUploadState(local, small);
    const live = upload.timer.filter(entry => !entry.deletedAt);
    expect(new TextEncoder().encode(JSON.stringify(upload)).length).toBeLessThanOrEqual(small);
    expect(live.length).toBeGreaterThan(10);
    expect(live.length).toBeLessThan(300);
    expect(live[0].id).toBe("big-0");
    expect(upload.timer.some(entry => entry.id === "gone")).toBe(true);
    expect(cloudUploadState(local).timer).toHaveLength(301);
  });

  it("merges layout per page and prefers the newer side on conflicts", () => {
    const local = { ...createCfopCloudState(), capturedAt: 200, layout: { timer: { preset: "focus" } } };
    const remote = { ...createCfopCloudState(), capturedAt: 100, layout: { timer: { preset: "analysis" }, history: { preset: "focus" } } };
    expect(mergeCfopCloudStates(local, remote).layout).toEqual({ timer: { preset: "focus" }, history: { preset: "focus" } });
    expect(mergeCfopCloudStates({ ...local, capturedAt: 50 }, remote).layout?.timer).toEqual({ preset: "analysis" });
  });
});
