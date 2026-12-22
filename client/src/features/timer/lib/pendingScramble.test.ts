// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { readPendingScramble, writePendingScramble } from "./pendingScramble";

describe("scramble đang chờ giải", () => {
  beforeEach(() => window.sessionStorage.clear());

  it("trả lại đúng scramble của cùng loại Rubik và chế độ luyện", () => {
    writePendingScramble({ eventId: "222", practiceKind: "standard", scramble: "R U R'", draw: null });
    expect(readPendingScramble("222", "standard")?.scramble).toBe("R U R'");
    expect(readPendingScramble("333", "standard")).toBeNull();
    expect(readPendingScramble("222", "pll")).toBeNull();
  });

  it("bỏ qua khi đã giải xong hoặc dữ liệu hỏng", () => {
    writePendingScramble({ eventId: "333", practiceKind: "standard", scramble: "F2", draw: null });
    writePendingScramble(null);
    expect(readPendingScramble("333", "standard")).toBeNull();
    window.sessionStorage.setItem("cfop-timer-pending-scramble", "{");
    expect(readPendingScramble("333", "standard")).toBeNull();
  });
});
