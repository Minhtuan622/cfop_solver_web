import { describe, expect, it } from "vitest";
import { wcaAverage, wcaMean } from "../shared/wcaAverage";

describe("trung bình WCA", () => {
  it("cắt từng lượt tới phần trăm giây rồi làm tròn kết quả", () => {
    expect(wcaMean([10_010, 10_020, 10_020])).toBe(10_020);
    expect(wcaMean([10_019, 10_019, 10_019])).toBe(10_010);
  });

  it("ao5 bỏ một lượt mỗi đầu, hai DNF là DNF", () => {
    expect(wcaAverage([9_000, 10_000, 11_000, 12_000, null])).toBe(11_000);
    expect(wcaAverage([9_000, 10_000, 11_000, null, null])).toBeNull();
  });

  it("ao100 bỏ năm lượt mỗi đầu như csTimer", () => {
    const values: (number | null)[] = Array.from(
      { length: 100 },
      (_, index) => (index + 1) * 1000
    );
    expect(wcaAverage(values)).toBe(50_500);
    values.fill(null, 0, 5);
    expect(wcaAverage(values)).not.toBeNull();
    values[5] = null;
    expect(wcaAverage(values)).toBeNull();
  });
});
