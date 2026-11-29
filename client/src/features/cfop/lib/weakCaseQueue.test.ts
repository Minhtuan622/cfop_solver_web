import { beforeEach, describe, expect, it } from "vitest";
import { readCfopStudy, readMasteredCfopCaseKeys, writeMasteredCfopCaseKeys } from "./cfopStudy";
import { queueWeakCasesForReview, weakCaseQueued } from "./weakCaseQueue";

beforeEach(() => localStorage.clear());

describe("đẩy case yếu vào lịch ôn", () => {
  it("tạo bản ghi đến hạn ngay, bỏ dấu đã thuộc và không cộng dồn khi bấm lại", () => {
    writeMasteredCfopCaseKeys(new Set(["pll:PLL-Ua"]));
    const refs = [
      { family: "pll" as const, id: "PLL-Ua", ms: 2400 },
      { family: "oll" as const, id: "OLL-21", ms: 3100 },
    ];
    const now = 1_700_000_000_000;
    expect(queueWeakCasesForReview(refs, now)).toBe(2);
    const study = readCfopStudy();
    expect(study.records["pll:PLL-Ua"]).toMatchObject({ attempts: 1, lapses: 1, lastGrade: "again", dueAt: now, lastMs: 2400 });
    expect(readMasteredCfopCaseKeys().has("pll:PLL-Ua")).toBe(false);
    expect(weakCaseQueued(refs, now + 1).size).toBe(2);
    expect(queueWeakCasesForReview(refs, now + 1)).toBe(0);
    expect(readCfopStudy().records["pll:PLL-Ua"].lapses).toBe(1);
  });
});
