// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cloudStateInput } from "../../../server/routers/inputs";
import { applyCfopCloudState, cloudUploadState, createCfopCloudState, mergeCfopCloudStates } from "./cloudSync";
import { addSolveHistory, deleteSolveHistoryMany, importSolveHistory, readSolveHistory } from "./solveHistory";

const overTheWire = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

describe("A02: xoá hàng loạt không bị thiết bị khác hồi lại", () => {
  beforeEach(() => localStorage.clear());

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

  it("bộ nhớ đầy thì bớt vết xoá cũ trước, không bỏ lượt còn sống", () => {
    const entries = Array.from({ length: 3_000 }, (_, i) => ({ id: `s${i}`, createdAt: 10_000 - i, elapsedMs: 10_000, deletedAt: i < 10 ? undefined : 20_000 - i }));
    const original = Storage.prototype.setItem;
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (value.length > 100_000) throw new DOMException("full", "QuotaExceededError");
      original.call(this, key, value);
    });
    importSolveHistory(entries);
    full.mockRestore();
    expect(readSolveHistory()).toHaveLength(10);
  });
});
