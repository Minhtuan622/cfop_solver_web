import { describe, expect, it } from "vitest";
import { normalizeLetterScheme, parseMemoLetters, SPEFFZ_LETTERS } from "../lib/bldMemoCheck";
import { schemeDraftError } from "./BldLetterSchemeEditor";

const speffz = () => SPEFFZ_LETTERS.split("");

describe("schemeDraftError", () => {
  it("accepts the default Speffz letters", () => {
    expect(schemeDraftError(speffz())).toBeNull();
  });

  it("refuses a comma, which would silently reset the whole set to Speffz on save", () => {
    const letters = speffz();
    letters[3] = ",";
    expect(normalizeLetterScheme({ edgeLetters: letters }).edgeLetters).toEqual(speffz());
    expect(schemeDraftError(letters)).toBe("invalid");
  });

  it("refuses a dash, which saves but can never be typed in a memo", () => {
    const letters = speffz();
    letters[5] = "-";
    expect(parseMemoLetters("-")).toEqual([]);
    expect(schemeDraftError(letters)).toBe("invalid");
  });

  it("still reports empty cells and repeated letters", () => {
    const empty = speffz();
    empty[0] = "";
    expect(schemeDraftError(empty)).toBe("empty");
    const repeated = speffz();
    repeated[1] = "A";
    expect(schemeDraftError(repeated)).toBe("duplicate");
  });

  it("accepts letters and digits outside Speffz", () => {
    const letters = speffz();
    letters[0] = "Đ";
    letters[1] = "7";
    expect(schemeDraftError(letters)).toBeNull();
  });
});
