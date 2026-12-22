import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addSolveHistory, importSolveHistory, readSolveHistory, readStoredSolveHistory, SOLVE_HISTORY_TRIMMED_EVENT, type SolveHistoryEntry } from "./solveHistory";
import { SOLVE_HISTORY_LIMIT } from "@shared/solveHistoryLimits";

const KEY = "cfop-solve-history-v1";
const entry = (index: number, now = 1_700_000_000_000): SolveHistoryEntry => ({
  id: `e${index}`,
  createdAt: now - index * 60_000,
  elapsedMs: 10_000 + index,
  inspectionMs: 0,
  input: "R U R' U'",
  inputKind: "scramble",
  moves: 0,
  penalty: "none",
  solution: "",
  note: "",
  tags: [],
  phaseSplits: [],
});
const solve = () => addSolveHistory({ elapsedMs: 9_000, inspectionMs: 0, input: "F R U", inputKind: "scramble", moves: 0 });

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("lịch sử giải không còn dừng ở 500 lượt", () => {
  it("giải thêm sau 600 lượt vẫn giữ đủ cả 601 lượt", () => {
    localStorage.setItem(KEY, JSON.stringify(Array.from({ length: 600 }, (_, index) => entry(index))));
    solve();
    expect(readSolveHistory()).toHaveLength(601);
  });

  it("lượt nhập từ bản lưu không bị cắt về 500 ở lượt giải kế", () => {
    importSolveHistory(Array.from({ length: 2_000 }, (_, index) => entry(index)));
    solve();
    expect(readSolveHistory()).toHaveLength(2_001);
  });

  it("giữ tối đa 10.000 lượt gần nhất", () => {
    expect(SOLVE_HISTORY_LIMIT).toBe(10_000);
    localStorage.setItem(KEY, JSON.stringify(Array.from({ length: SOLVE_HISTORY_LIMIT }, (_, index) => entry(index))));
    const added = solve();
    const history = readSolveHistory();
    expect(history).toHaveLength(SOLVE_HISTORY_LIMIT);
    expect(history[0].id).toBe(added.id);
    expect(history.some(item => item.id === `e${SOLVE_HISTORY_LIMIT - 1}`)).toBe(false);
  });

  it("bộ nhớ đầy thì bỏ vết từng nước trước, rồi bỏ lượt cũ nhất, lượt vừa giải vẫn được lưu", () => {
    localStorage.setItem(KEY, JSON.stringify(Array.from({ length: 300 }, (_, index) => ({ ...entry(index), solution: "R U", moveTimes: [0, 100] }))));
    const original = Storage.prototype.setItem;
    const QUOTA = 40_000;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === KEY && value.length > QUOTA) throw new DOMException("full", "QuotaExceededError");
      return original.call(this, key, value);
    });
    const trimmed = vi.fn();
    window.addEventListener(SOLVE_HISTORY_TRIMMED_EVENT, event => trimmed((event as CustomEvent<number>).detail), { once: true });
    const added = solve();
    const history = readSolveHistory();
    expect(history[0].id).toBe(added.id);
    expect(history.length).toBeLessThan(301);
    expect(history.length).toBeGreaterThan(50);
    expect(history.filter(item => item.moveTimes).length).toBeLessThanOrEqual(200);
    expect(trimmed).toHaveBeenCalledWith(301 - history.length);
  });

  it("bộ nhớ đầy chỉ bỏ chừng đúng số lượt cần để ghi được", () => {
    importSolveHistory(Array.from({ length: 300 }, (_, index) => entry(index)));
    const original = Storage.prototype.setItem;
    const quota = localStorage.getItem(KEY)!.length;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === KEY && value.length > quota) throw new DOMException("full", "QuotaExceededError");
      return original.call(this, key, value);
    });
    solve();
    expect(readSolveHistory().length).toBeGreaterThan(295);
  });

  it("đọc lại khi dữ liệu chưa đổi không phải kiểm tra lại từng lượt, nhưng đổi ở tab khác thì đọc mới", () => {
    localStorage.setItem(KEY, JSON.stringify([entry(1), entry(2)]));
    const first = readStoredSolveHistory();
    const second = readStoredSolveHistory();
    expect(second).not.toBe(first);
    expect(second[0]).toBe(first[0]);
    localStorage.setItem(KEY, JSON.stringify([entry(3)]));
    expect(readStoredSolveHistory().map(item => item.id)).toEqual(["e3"]);
  });
});
