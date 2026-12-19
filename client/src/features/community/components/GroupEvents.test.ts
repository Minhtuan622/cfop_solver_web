import { describe, expect, it } from "vitest";
import { localInputToMs, monthLabel } from "./GroupEvents";

describe("giờ bắt đầu buổi tập", () => {
  it("đọc giá trị của ô chọn ngày giờ theo giờ máy, bỏ giá trị lạ", () => {
    expect(localInputToMs("2026-12-21T19:30")).toBe(new Date(2026, 11, 21, 19, 30).getTime());
    expect(localInputToMs("")).toBeNull();
    expect(localInputToMs("21/12/2026 19:30")).toBeNull();
  });
});

describe("tháng trên ô ngày", () => {
  it("gọn một dòng", () => {
    expect(monthLabel(new Date(2026, 11, 21), "vi")).toBe("T12");
    expect(monthLabel(new Date(2026, 11, 21), "en")).toBe("Dec");
  });
});
