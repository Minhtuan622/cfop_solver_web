import { describe, expect, it } from "vitest";
import { buildIcs } from "./ics";

describe("buildIcs", () => {
  const now = new Date("2026-12-08T10:00:00Z");
  it("converts WCIF offsets to UTC and escapes text", () => {
    const text = buildIcs(
      [{ uid: "a@x", title: "3x3, vòng 1; nhóm 2", start: "2026-12-12T09:30:00+07:00", end: "2026-12-12T10:00:00+07:00", location: "Phòng A" }],
      "Giải",
      now
    );
    expect(text).toContain("DTSTART:20261212T023000Z");
    expect(text).toContain("DTEND:20261212T030000Z");
    expect(text).toContain("SUMMARY:3x3\\, vòng 1\\; nhóm 2");
    expect(text.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("folds long lines at 75 bytes without splitting characters", () => {
    const text = buildIcs([{ uid: "b", title: "Ạ".repeat(60), start: "2026-12-12T00:00:00Z", end: "2026-12-12T01:00:00Z" }], "x", now);
    for (const line of text.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(text.replace(/\r\n /g, "")).toContain(`SUMMARY:${"Ạ".repeat(60)}`);
  });
});
