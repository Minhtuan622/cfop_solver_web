import { describe, expect, it } from "vitest";
import { compDateLabel } from "./compDate";

describe("Club competition calendar labels", () => {
  it.each(["2026-02-29", "1900-02-29", "2026-04-31", "2026-13-01", "2026-01-00",
    "2026-2-01", "2026-02-1", "2026-01-01-extra", "2026-12-27\n", "2026-12-27 ", "not a date", ""])(
    "shows invalid legacy date %j verbatim rather than normalizing it",
    heldOn => {
      expect(compDateLabel(heldOn, "vi")).toBe(heldOn);
      expect(compDateLabel(heldOn, "en")).toBe(heldOn);
    },
  );

  it.each(["2026-12-27", "2028-02-29", "2000-02-29", "0001-01-01", "0099-12-31", "0000-02-29"])(
    "formats exact valid ISO date %s in both existing locales",
    heldOn => {
      const date = new Date(heldOn + "T00:00:00.000Z");
      const common: Intl.DateTimeFormatOptions = { year: "numeric", timeZone: "UTC", ...(heldOn.startsWith("0000-") ? { era: "short" } : {}) };
      expect(compDateLabel(heldOn, "en")).toBe(new Intl.DateTimeFormat("en-US", { ...common, day: "numeric", month: "short" }).format(date));
      expect(compDateLabel(heldOn, "vi")).toBe(new Intl.DateTimeFormat("vi-VN", { ...common, day: "2-digit", month: "2-digit" }).format(date));
    },
  );
});
