import { describe, expect, it } from "vitest";
import { parseTypedTime } from "./typedTime";

describe("parseTypedTime", () => {
  it.each([
    ["12.34", 12_340], ["12,34", 12_340], ["1:02.34", 62_340], ["1234", 12_340],
    ["10234", 62_340], ["95", 950], ["75.5", 75_500], ["1:00:00", 3_600_000],
  ])("reads %s", (raw, ms) => expect(parseTypedTime(raw)).toBe(ms));

  it.each(["", "0", "abc", "1:75", "12.34.5", "-3"])("rejects %j", raw => expect(parseTypedTime(raw)).toBeNull());
});
