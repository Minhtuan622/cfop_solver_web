// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cloudStateInput } from "../../../server/routers/inputs";
import { applyCfopCloudState, cloudUploadState, createCfopCloudState, keepTrimmedEntries, mergeCfopCloudStates } from "./cloudSync";
import { addSolveHistory, deleteSolveHistoryMany, importSolveHistory, readSolveHistory, readStoredSolveHistory, SolveHistoryStorageError } from "./solveHistory";

const overTheWire = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

describe("A02: xoá hàng loạt không bị thiết bị khác hồi lại", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("B ngoại tuyến, A xoá 250 lượt, B kết nối lại: 0 lượt quay về", () => {
    importSolveHistory(Array.from({ length: 300 }, (_, i) => ({ id: `s${i}`, createdAt: 1_000 + i, elapsedMs: 10_000, inputKind: "scramble" })));
    const deviceB = overTheWire(createCfopCloudState());
    const removed = readSolveHistory().slice(0, 250).map(entry => entry.id);
    deleteSolveHistoryMany(removed);
    const cloud = overTheWire(cloudUploadState(createCfopCloudState()));
    expect(cloudStateInput.safeParse(cloud).success).toBe(true);

    // B gộp bản mây rồi gửi lên; gộp lại lần nữa vẫn vậy.
    let merged = mergeCfopCloudStates(deviceB, cloud);
    merged = mergeCfopCloudStates(overTheWire(merged), cloud);
    localStorage.clear();
    applyCfopCloudState(merged);
    expect(readSolveHistory()).toHaveLength(50);
    const again = mergeCfopCloudStates(deviceB, overTheWire(cloudUploadState(createCfopCloudState())));
    expect(again.timer.filter(entry => !entry.deletedAt)).toHaveLength(50);
  });

  it("vết xoá lưu gọn, lượt còn sống giữ nguyên", () => {
    const kept = addSolveHistory({ elapsedMs: 9_000, inspectionMs: 0, input: "R", inputKind: "scramble", moves: 1 });
    const gone = addSolveHistory({ elapsedMs: 8_000, inspectionMs: 0, input: "U", inputKind: "scramble", moves: 1 });
    deleteSolveHistoryMany([gone.id]);
    const stored = JSON.parse(localStorage.getItem("cfop-solve-history-v1")!) as Record<string, unknown>[];
    expect(Object.keys(stored.find(entry => entry.id === gone.id)!).sort()).toEqual(["createdAt", "deletedAt", "id"]);
    expect(readSolveHistory().map(entry => entry.id)).toEqual([kept.id]);
  });

  it("không nhập một bản không đủ dung lượng bằng cách bỏ vết xoá", () => {
    const entries = Array.from({ length: 3_000 }, (_, i) => ({ id: `s${i}`, createdAt: 10_000 - i, elapsedMs: 10_000, deletedAt: i < 10 ? undefined : 20_000 - i }));
    const original = Storage.prototype.setItem;
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (value.length > 100_000) throw new DOMException("full", "QuotaExceededError");
      original.call(this, key, value);
    });
    expect(() => importSolveHistory(entries)).toThrow(SolveHistoryStorageError);
    full.mockRestore();
    expect(readSolveHistory()).toHaveLength(0);
  });
  it("quota 65k: 1.500 vết xoá đã lưu phải sống sót khi lần ghi mới bị từ chối", () => {
    importSolveHistory(Array.from({ length: 1_500 }, (_, index) => ({
      id: `old-${index}`, createdAt: 1_000 + index, elapsedMs: 15_000, inputKind: "scramble",
    })));
    const offlineDevice = overTheWire(createCfopCloudState());
    deleteSolveHistoryMany(readSolveHistory().map(entry => entry.id));
    const previous = localStorage.getItem("cfop-solve-history-v1");
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === "cfop-solve-history-v1" && value.length > 65_000)
        throw new DOMException("full", "QuotaExceededError");
      return original.call(this, key, value);
    });
    expect(() => addSolveHistory({ elapsedMs: 12_000, inspectionMs: 0, input: "R", inputKind: "scramble", moves: 1 })).toThrow(SolveHistoryStorageError);
    expect(localStorage.getItem("cfop-solve-history-v1")).toBe(previous);
    expect(readStoredSolveHistory().filter(entry => entry.deletedAt)).toHaveLength(1_500);
    const cloud = overTheWire(cloudUploadState(createCfopCloudState()));
    const merged = mergeCfopCloudStates(offlineDevice, cloud);
    expect(merged.timer.filter(entry => !entry.deletedAt)).toEqual([]);
    expect(merged.timer.filter(entry => entry.deletedAt)).toHaveLength(1_500);
  });

  it("bản gộp chứa tombstone vẫn thắng local còn sống khi máy đầy không áp dụng được", () => {
    const solve = addSolveHistory({ elapsedMs: 10_000, inspectionMs: 0, input: "R", inputKind: "scramble", moves: 1 });
    const deleted = { ...solve, deletedAt: Date.now() };
    expect(keepTrimmedEntries([solve], [deleted])).toEqual([deleted]);
  });

});
