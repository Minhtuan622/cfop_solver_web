import { describe, expect, it } from "vitest";
import { scrambleToSpeech } from "./speech";

describe("scrambleToSpeech", () => {
  it("spells primes and doubles in English", () => {
    expect(scrambleToSpeech("R U' F2 Rw 3Fw'", "en")).toBe("R, U prime, F two, R wide, 3F wide prime");
  });

  it("uses Vietnamese words", () => {
    expect(scrambleToSpeech("R' U2", "vi")).toBe("R ngược, U hai");
  });

  it("passes through tokens it does not know and ignores extra spaces", () => {
    expect(scrambleToSpeech("  R   (3,0)/  ", "en")).toBe("R, (3,0)/");
  });
});
