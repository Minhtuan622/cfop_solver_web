import { describe, expect, it } from "vitest";
import { solverLinkFor, timerLinkFor } from "./scrambleLinks";

describe("scrambleLinks", () => {
  it("builds a timer link that the timer parses back", () => {
    expect(timerLinkFor("333", "R U R' F2")).toBe("/timer?event=333&scramble=R+U+R%27+F2");
    expect(timerLinkFor("minx", "R++ D-- U'")).toContain("event=minx");
  });
  it("maps events to solvers and leaves out events with none", () => {
    expect(solverLinkFor("333", "R U R'")).toBe("/?k=cfop&s=R+U+R%27");
    expect(solverLinkFor("333bf", "R U")).toContain("k=bld");
    expect(solverLinkFor("444", "Rw U")).toContain("k=444red");
    expect(solverLinkFor("fto", "R U")).toBeNull();
    expect(solverLinkFor("333", "R U <script>")).toBeNull();
  });
});
