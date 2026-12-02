import { describe, expect, it } from "vitest";
import { OTHER_PUZZLES } from "@/features/puzzle-solver/lib/puzzleSolve";
import { parseShareParams } from "@/features/puzzle-solver/lib/shareLink";
import { words } from "@/lib/i18n";
import {
  DEFAULT_SOLVE_METHOD_ID,
  SOLVE_METHODS,
  isMethodPuzzle,
  legacyMethods,
  solveMethodByChoice,
  solveMethodById,
  solveMethodByShareKind,
  wizardMethods,
} from "./solveMethods";

describe("bảng đăng ký phương pháp giải", () => {
  it("mỗi phương pháp có id, kind chia sẻ và giá trị loại khối riêng", () => {
    for (const key of ["id", "shareKind", "choice"] as const) {
      const values = SOLVE_METHODS.map(method => method[key]);
      expect(new Set(values).size, key).toBe(values.length);
    }
  });

  it("có CFOP, Roux, FM (Fewest Moves) ở màn Chọn phương pháp và BLD ở giao diện riêng", () => {
    expect(wizardMethods().map(method => method.id)).toEqual(["lbl", "cfop", "roux", "fm"]);
    expect(legacyMethods().map(method => method.id)).toEqual(["bld"]);
    expect(DEFAULT_SOLVE_METHOD_ID).toBe("cfop");
  });

  it("phương pháp dùng bộ giải puzzle phải trỏ tới bộ giải có thật", () => {
    for (const method of SOLVE_METHODS.filter(item => item.engine === "puzzle")) {
      expect(method.puzzleId, method.id).toBeTruthy();
      expect(OTHER_PUZZLES, method.id).toHaveProperty(method.puzzleId!);
    }
    expect(isMethodPuzzle("333roux")).toBe(true);
    expect(isMethodPuzzle("222")).toBe(false);
  });

  it("tra phương pháp theo id, kind chia sẻ và giá trị loại khối", () => {
    expect(solveMethodById("roux").puzzleId).toBe("333roux");
    expect(solveMethodById("không-có").id).toBe("cfop");
    expect(solveMethodByShareKind("fm")?.id).toBe("fm");
    expect(solveMethodByShareKind("333roux")?.id).toBe("roux");
    expect(solveMethodByShareKind("222")).toBeUndefined();
    expect(solveMethodByChoice("bld")?.id).toBe("bld");
  });

  it("kind chia sẻ của mọi phương pháp được link chia sẻ chấp nhận", () => {
    for (const method of SOLVE_METHODS) {
      expect(parseShareParams(`?k=${method.shareKind}&s=R+U`), method.id).not.toBeNull();
    }
  });

  it("mọi chuỗi giao diện của phương pháp có đủ tiếng Việt và tiếng Anh", () => {
    for (const method of SOLVE_METHODS) {
      const keys = [method.labelKey, method.hintKey, ...(method.badgeKey ? [method.badgeKey] : [])];
      for (const key of keys) {
        expect(words[key]?.[0], `vi ${key}`).toBeTruthy();
        expect(words[key]?.[1], `en ${key}`).toBeTruthy();
      }
    }
  });
});
