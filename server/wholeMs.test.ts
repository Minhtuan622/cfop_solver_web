import { describe, expect, it } from "vitest";
import { resultInput, wholeMs } from "./routers/inputs";

describe("wholeMs", () => {
  it("làm tròn mili giây lẻ từ bộ bấm giờ thay vì từ chối", () => {
    expect(wholeMs(1, 3_600_000).parse(8123.4)).toBe(8123);
    expect(wholeMs(1, 3_600_000).parse(8123.6)).toBe(8124);
  });

  it("vẫn giữ giới hạn sau khi làm tròn", () => {
    expect(wholeMs(1, 100).safeParse(0.2).success).toBe(false);
    expect(wholeMs(1, 100).safeParse(100.4).success).toBe(true);
    expect(wholeMs(1, 100).safeParse(100.6).success).toBe(false);
  });

  it("phòng thi nhận thời gian lẻ", () => {
    const parsed = resultInput.parse({ code: "ABC123", roundId: 1, elapsedMs: 9876.54, inspectionMs: 3210.9, penalty: "none" });
    expect(parsed.elapsedMs).toBe(9877);
    expect(parsed.inspectionMs).toBe(3211);
  });
});
