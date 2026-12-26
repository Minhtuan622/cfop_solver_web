import { describe, expect, it } from "vitest";
import { attemptField, fieldAttempt, rebaseFields } from "./attemptFields";

describe("ô nhập lượt của giải CLB", () => {
  it("đọc số gõ liền như csTimer và giữ án phạt", () => {
    expect(fieldAttempt({ text: "1234", penalty: "none" })).toEqual({ ms: 12_340, penalty: "none" });
    expect(fieldAttempt({ text: "1:02.34", penalty: "+2" })).toEqual({ ms: 62_340, penalty: "+2" });
    expect(fieldAttempt({ text: "", penalty: "DNF" })).toEqual({ ms: 0, penalty: "DNF" });
  });

  it("ô trống là chưa nhập, chữ lạ hay +2 không có thời gian là sai", () => {
    expect(fieldAttempt({ text: " ", penalty: "none" })).toBeNull();
    expect(fieldAttempt({ text: "abc", penalty: "none" })).toBeUndefined();
    expect(fieldAttempt({ text: "", penalty: "+2" })).toBeUndefined();
  });

  it("mở lại lượt đã lưu đúng như đã gõ", () => {
    expect(attemptField({ ms: 62_340, penalty: "+2" })).toEqual({ text: "1:02.34", penalty: "+2" });
    expect(attemptField({ ms: 9_050, penalty: "none" })).toEqual({ text: "9.05", penalty: "none" });
    expect(attemptField(null)).toEqual({ text: "", penalty: "none" });
  });
});

describe("giờ đang lưu đổi trong lúc đang nhập", () => {
  it("ô chưa sửa theo giờ mới, ô đang sửa giữ nguyên để còn báo xung đột", () => {
    const mine = { text: "9.00", penalty: "none" as const };
    const next = rebaseFields(
      [mine, attemptField(null)],
      [null, null],
      [{ ms: 10_000, penalty: "none" }, { ms: 11_000, penalty: "none" }],
    );
    expect(next.fields).toEqual([mine, { text: "11.00", penalty: "none" }]);
    expect(next.base).toEqual([null, { ms: 11_000, penalty: "none" }]);
  });
});
