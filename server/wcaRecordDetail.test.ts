import { describe, expect, it } from "vitest";
import { countingAttempts, matchingResults } from "./services/wca/recordDetail";
import type { WcaPersonResultPayload } from "./services/wca/types";

const result = (patch: Partial<WcaPersonResultPayload>): WcaPersonResultPayload => ({
  id: 1,
  competition_id: "VietNamOpen2024",
  event_id: "333",
  round_type_id: "f",
  best: 500,
  average: 650,
  attempts: [500, 600, 700, 650, 800],
  ...patch,
});

describe("countingAttempts", () => {
  it("marks only the attempt that is the single", () => {
    expect(countingAttempts([700, 500, 500, 600, 800], "single", 500)).toEqual([false, true, false, false, false]);
  });

  it("drops the best and the worst attempt of an average of 5", () => {
    expect(countingAttempts([500, 600, 700, 650, 800], "average", 650)).toEqual([false, true, true, true, false]);
  });

  it("treats a DNF as the worst attempt", () => {
    expect(countingAttempts([500, -1, 700, 650, 800], "average", 717)).toEqual([false, false, true, true, true]);
  });

  it("counts every attempt of a mean of 3", () => {
    expect(countingAttempts([2500, 2600, 2700], "average", 2600)).toEqual([true, true, true]);
  });
});

describe("matchingResults", () => {
  it("finds the results whose single or average equals the value", () => {
    const results = [result({ id: 1 }), result({ id: 2, best: 480, average: 650 }), result({ id: 3, event_id: "222", best: 500 })];
    expect(matchingResults(results, "333", "single", 500).map(item => item.id)).toEqual([1]);
    expect(matchingResults(results, "333", "average", 650).map(item => item.id)).toEqual([1, 2]);
  });
});
