// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { cloudStateInput } from "../../../../../server/routers/inputs";
import {
  activeCustomIds,
  effectiveAlgorithm,
  mergeCustomAlgorithms,
  normalizeCustomAlgorithms,
  readCustomAlgorithms,
  setCustomAlgorithm,
  writeCustomAlgorithms,
} from "./cfopCustomAlgorithms";

beforeEach(() => window.localStorage.clear());

describe("công thức riêng", () => {
  it("lưu, đọc lại và dùng công thức riêng thay cho mặc định", () => {
    const map = setCustomAlgorithm({}, "OLL-27", "R U R' U R U2 R'", 100);
    writeCustomAlgorithms(map);
    expect(readCustomAlgorithms()).toEqual({ "OLL-27": { algorithm: "R U R' U R U2 R'", updatedAt: 100 } });
    expect(effectiveAlgorithm(map, "OLL-27", "default")).toBe("R U R' U R U2 R'");
    expect(effectiveAlgorithm(map, "OLL-28", "default")).toBe("default");
  });

  it("về mặc định để lại dấu xoá nhưng không còn tính là công thức riêng", () => {
    const reset = setCustomAlgorithm(setCustomAlgorithm({}, "OLL-27", "R U", 1), "OLL-27", "", 2);
    expect(reset["OLL-27"]).toEqual({ algorithm: "", updatedAt: 2 });
    expect(effectiveAlgorithm(reset, "OLL-27", "default")).toBe("default");
    expect(activeCustomIds(reset)).toEqual([]);
  });

  it("bỏ dữ liệu hỏng khi đọc", () => {
    expect(normalizeCustomAlgorithms({ a: { algorithm: 5, updatedAt: 1 }, b: null, c: { algorithm: "R", updatedAt: 3 } })).toEqual({ c: { algorithm: "R", updatedAt: 3 } });
    expect(normalizeCustomAlgorithms([1, 2])).toEqual({});
  });
});

describe("đồng bộ giữa hai thiết bị", () => {
  it("bản mới hơn thắng theo từng case, case chỉ có một phía vẫn được giữ", () => {
    const local = { a: { algorithm: "R U", updatedAt: 10 }, b: { algorithm: "L", updatedAt: 1 } };
    const remote = { a: { algorithm: "R U'", updatedAt: 5 }, b: { algorithm: "L'", updatedAt: 9 }, c: { algorithm: "F", updatedAt: 2 } };
    expect(mergeCustomAlgorithms(local, remote, true)).toEqual({
      a: { algorithm: "R U", updatedAt: 10 },
      b: { algorithm: "L'", updatedAt: 9 },
      c: { algorithm: "F", updatedAt: 2 },
    });
  });

  it("dấu xoá mới hơn thắng công thức cũ ở máy kia", () => {
    const merged = mergeCustomAlgorithms({ a: { algorithm: "", updatedAt: 20 } }, { a: { algorithm: "R U", updatedAt: 10 } }, false);
    expect(merged?.a.algorithm).toBe("");
  });

  it("server nhận trường customAlgorithms và vẫn hợp lệ khi thiếu", () => {
    const base = {
      schema: "cfop-account-cloud-state" as const,
      schemaVersion: 2 as const,
      capturedAt: 1,
      timer: [],
      lastLayer: { study: {}, masteredCaseKeys: [] },
      bldProfile: {},
      bldLearningPath: {},
    };
    expect(cloudStateInput.safeParse(base).success).toBe(true);
    const withCustom = cloudStateInput.safeParse({ ...base, customAlgorithms: { "OLL-27": { algorithm: "R U", updatedAt: 3 } } });
    expect(withCustom.success && withCustom.data.customAlgorithms).toEqual({ "OLL-27": { algorithm: "R U", updatedAt: 3 } });
    expect(cloudStateInput.safeParse({ ...base, customAlgorithms: { x: { algorithm: "R".repeat(601), updatedAt: 3 } } }).success).toBe(false);
  });
});
