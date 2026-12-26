import { beforeEach, describe, expect, it } from "vitest";
import { addCubeLog, createCube, cubePuzzleOf, liveLogs, mergeCubes, readActiveCubeId, readCubes, readStoredCubes, removeCube, removeCubeLog, renameCube, restoreCubes } from "./cubes";
import { createCfopCloudState, mergeCfopCloudStates, parseCfopCloudState } from "./cloudSync";
import { addSolveHistory, readSolveHistory, updateSolveHistory } from "./solveHistory";

const solve = { elapsedMs: 9_000, inspectionMs: 0, input: "R U", inputKind: "scramble" as const, moves: 0 };

describe("sổ khối", () => {
  beforeEach(() => localStorage.clear());

  it("MBLD và FMC không gắn khối, OH và BLD dùng chung khối 3x3", () => {
    expect(cubePuzzleOf("333oh")).toBe("333");
    expect(cubePuzzleOf("555bf")).toBe("555");
    expect(cubePuzzleOf("333mbf")).toBeNull();
    expect(cubePuzzleOf("333fm")).toBeNull();
  });

  it("khối đầu tiên của một loại được dùng ngay, khối sau thì không tự đổi", () => {
    const first = createCube("  WeiLong  ", "333")!;
    createCube("RS3M", "333");
    expect(readCubes().map(cube => cube.name)).toEqual(["WeiLong", "RS3M"]);
    expect(readActiveCubeId("333", readCubes())).toBe(first.id);
    removeCube(first.id);
    expect(readActiveCubeId("333", readCubes())).toBe("");
    expect(readStoredCubes()).toHaveLength(2);
  });

  it("lượt giải cũ không có khối vẫn đọc được, lượt mới giữ mã khối", () => {
    addSolveHistory(solve);
    const cube = createCube("RS3M", "333")!;
    const tagged = addSolveHistory({ ...solve, cubeId: cube.id });
    expect(readSolveHistory().map(entry => entry.cubeId)).toEqual([cube.id, undefined]);
    expect(updateSolveHistory(tagged.id, { cubeId: undefined })[0]!.cubeId).toBeUndefined();
  });

  it("hai máy cùng ghi bảo dưỡng thì giữ cả hai, lần đã xoá không sống lại", () => {
    const cube = createCube("RS3M", "333", 1)!;
    const base = readStoredCubes();
    addCubeLog(cube.id, { kind: "lube", day: "2026-12-20" });
    const phone = readStoredCubes();
    localStorage.clear();
    const desktop = [{ ...base[0]!, name: "RS3M V5", updatedAt: 5, logs: [{ id: "d1", kind: "tension" as const, day: "2026-12-22", note: "" }] }];
    const [merged] = mergeCubes(phone, desktop, true);
    expect(merged!.name).toBe("RS3M V5");
    expect(liveLogs(merged!).map(log => log.kind)).toEqual(["tension", "lube"]);
    localStorage.setItem("cfop-cubes-v1", JSON.stringify([merged]));
    removeCubeLog(cube.id, "d1");
    const [again] = mergeCubes(readStoredCubes(), desktop, false);
    expect(liveLogs(again!).map(log => log.kind)).toEqual(["lube"]);
  });

  it("khối đã xoá ở một máy không sống lại khi gộp", () => {
    const cube = createCube("RS3M", "333", 1)!;
    const other = readStoredCubes();
    removeCube(cube.id, 2);
    renameCube(cube.id, "x");
    expect(mergeCubes(readStoredCubes(), [{ ...other[0]!, updatedAt: 9 }], false)[0]!.deletedAt).toBe(2);
  });

  it("tab web cũ gửi lượt giải thiếu mã khối thì không làm mất mã", () => {
    const cube = createCube("RS3M", "333")!;
    addSolveHistory({ ...solve, cubeId: cube.id });
    const local = createCfopCloudState();
    const stale = structuredClone(local);
    delete stale.timer[0]!.cubeId;
    delete stale.cubes;
    stale.capturedAt = local.capturedAt + 1_000;
    const merged = mergeCfopCloudStates(local, parseCfopCloudState(stale));
    expect(merged.timer[0]!.cubeId).toBe(cube.id);
    expect(merged.cubes).toHaveLength(1);
  });

  it("file sao lưu đưa lại khối đã mất", () => {
    const cube = createCube("RS3M", "333")!;
    const backup = JSON.parse(JSON.stringify(readCubes()));
    localStorage.clear();
    restoreCubes(backup);
    expect(readCubes()[0]!.id).toBe(cube.id);
  });
});
