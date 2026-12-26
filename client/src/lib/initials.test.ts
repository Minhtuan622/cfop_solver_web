import { describe, expect, it } from "vitest";
import { initials } from "./initials";

describe("initials", () => {
  it("takes the first and last word", () => {
    expect(initials("Nguyễn Minh Anh")).toBe("NA");
    expect(initials("  an ")).toBe("A");
  });
  it("skips numbers and symbols", () => {
    expect(initials("Lê Linh 069")).toBe("LL");
    expect(initials("Minh 2009")).toBe("M");
    expect(initials("2009")).toBe("2");
  });
  it("has a fallback for an empty name", () => {
    expect(initials("")).toBe("?");
    expect(initials(" ", "CF")).toBe("CF");
  });
});
