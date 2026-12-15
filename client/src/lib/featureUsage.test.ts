import { beforeEach, describe, expect, it } from "vitest";
import { FEATURE_USAGE_KEY, featureOfPath, featureScores, recordFeatureVisit, sortByUsage } from "./featureUsage";

const DAY = 24 * 60 * 60 * 1000;

describe("featureUsage", () => {
  beforeEach(() => localStorage.removeItem(FEATURE_USAGE_KEY));

  it("maps a path to the most specific feature", () => {
    const features = ["/learn", "/learn/solve", "/wca"];
    expect(featureOfPath("/learn/solve?case=1", features)).toBe("/learn/solve");
    expect(featureOfPath("/learn/track/333", features)).toBe("/learn");
    expect(featureOfPath("/wca/persons/2016ABCD01", features)).toBe("/wca");
    expect(featureOfPath("/", features)).toBeNull();
  });

  it("counts close visits once and fades old ones", () => {
    const start = 1_000 * DAY;
    recordFeatureVisit("/timer", start);
    recordFeatureVisit("/timer", start + 60_000);
    expect(featureScores(start)["/timer"]).toBe(1);
    expect(featureScores(start + 14 * DAY)["/timer"]).toBeCloseTo(0.5);
  });

  it("puts the most used first and keeps the rest in order", () => {
    const now = 1_000 * DAY;
    recordFeatureVisit("/wca", now);
    recordFeatureVisit("/wca", now + DAY);
    recordFeatureVisit("/play", now + DAY);
    const sorted = sortByUsage(["/timer", "/learn", "/play", "/wca"], href => href, featureScores(now + DAY));
    expect(sorted).toEqual(["/wca", "/play", "/timer", "/learn"]);
  });

  it("ignores broken stored data", () => {
    localStorage.setItem(FEATURE_USAGE_KEY, "{broken");
    expect(featureScores()).toEqual({});
  });
});
