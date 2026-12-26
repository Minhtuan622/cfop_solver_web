import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import {
  forecastEvents,
  formatChance,
  lowConfidence,
  practiceSample,
  simulateForecast,
  usualRound,
  type ForecastInput,
} from "./forecast";

const NOW = Date.UTC(2026, 11, 26);
const DAY = 24 * 60 * 60 * 1000;

const entry = (
  id: number,
  elapsedMs: number,
  extra: Partial<SolveHistoryEntry> = {}
) =>
  ({
    id: String(id),
    createdAt: NOW - id * 1000,
    elapsedMs,
    penalty: "none",
    eventId: "333",
    ...extra,
  }) as SolveHistoryEntry;

const input = (extra: Partial<ForecastInput> = {}): ForecastInput => ({
  sample: Array.from({ length: 20 }, () => 10_000),
  round: usualRound("333"),
  slowdown: 0,
  pbSingle: null,
  pbAverage: null,
  rivals: null,
  rankBy: "average",
  ...extra,
});

describe("dự đoán trước giải", () => {
  it("skips events the timer cannot predict", () => {
    expect(forecastEvents(["333", "333fm", "333mbf", "pyram", "abc"])).toEqual([
      "333",
      "pyram",
    ]);
  });

  it("samples only recent competitive solves of the event", () => {
    const entries = [
      entry(1, 9000),
      entry(2, 8000, { penalty: "+2" }),
      entry(3, 7000, { penalty: "DNF" }),
      entry(4, 6000, { eventId: "222" }),
      entry(5, 5000, { createdAt: NOW - 91 * DAY }),
      entry(6, 4000, { sessionId: "oll" }),
    ];
    const sessions = [
      {
        id: "oll",
        name: "OLL",
        eventId: "333" as const,
        kind: "practice" as const,
        createdAt: 0,
      },
    ];
    expect(practiceSample(entries, sessions, "333", NOW)).toEqual([
      9000,
      10_000,
      null,
    ]);
  });

  it("refuses to guess from too few solves", () => {
    expect(
      simulateForecast(
        input({ sample: Array.from({ length: 11 }, () => 10_000) })
      )
    ).toBeNull();
  });

  it("compares a steady solver with their PB, the field and the slowdown", () => {
    const steady = simulateForecast(
      input({ pbSingle: 1100, pbAverage: 900, rivals: [800, 900, 1100, null] })
    )!;
    expect(steady).toMatchObject({
      passCutoff: null,
      singlePb: 1,
      averagePb: 0,
      typicalSingle: 1000,
      typicalAverage: 1000,
    });
    expect(steady.rank).toEqual({ high: 3, mid: 3, low: 3, total: 5 });
    const slower = simulateForecast(input({ slowdown: 0.15, pbSingle: 1100 }))!;
    expect(slower).toMatchObject({ singlePb: 0, typicalAverage: 1150 });
  });

  it("needs one attempt strictly under the cutoff", () => {
    const sample = Array.from({ length: 20 }, (_, index) =>
      index % 2 ? 9000 : 11_000
    );
    const round = {
      ...usualRound("333"),
      cutoff: { attempts: 2, centiseconds: 1000 },
    };
    expect(simulateForecast(input({ sample, round }))!.passCutoff).toBeCloseTo(
      0.75,
      1
    );
    const never = simulateForecast(input({ round, rivals: [1200] }))!;
    expect(never).toMatchObject({
      passCutoff: 0,
      typicalSingle: 1000,
      typicalAverage: null,
      rank: null,
    });
  });

  it("turns attempts over the time limit into DNF", () => {
    const single = { ...usualRound("333"), timeLimitCentiseconds: 1000 };
    expect(
      simulateForecast(input({ round: single }))!.typicalSingle
    ).toBeNull();
    const cumulative = {
      ...usualRound("666"),
      timeLimitCentiseconds: 2500,
      timeLimitCumulative: true,
    };
    expect(simulateForecast(input({ round: cumulative }))).toMatchObject({
      typicalSingle: 1000,
      typicalAverage: null,
    });
  });

  it("says how likely an average is when the sample is mostly DNF", () => {
    const sample = [...Array.from({ length: 11 }, () => null), 10_000];
    const forecast = simulateForecast(input({ sample }))!;
    expect(forecast.validAverage).toBeLessThan(0.01);
    expect(forecast.validSample).toBe(1);
    expect(lowConfidence(forecast, sample.length)).toBe(true);

    const steady = simulateForecast(input())!;
    expect(steady).toMatchObject({ validAverage: 1, validSample: 20 });
    expect(lowConfidence(steady, 20)).toBe(false);
    const missesCutoff = simulateForecast(
      input({
        round: {
          ...usualRound("333"),
          cutoff: { attempts: 2, centiseconds: 1000 },
        },
      })
    )!;
    expect(missesCutoff.validAverage).toBe(0);
    expect(lowConfidence(missesCutoff, 20)).toBe(false);
    expect(
      simulateForecast(input({ round: usualRound("333bf") }))!.validAverage
    ).toBeNull();
  });

  it("never claims certainty", () => {
    expect([formatChance(0), formatChance(0.424), formatChance(1)]).toEqual([
      "<1%",
      "42%",
      ">99%",
    ]);
  });
});
