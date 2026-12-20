import { describe, expect, it } from "vitest";
import { eventIcs, localInputToMs, monthLabel, msToLocalInput } from "./GroupEvents";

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

describe("thêm buổi tập vào lịch", () => {
  it("đổi qua lại với ô chọn ngày giờ", () => {
    const ms = new Date(2026, 11, 21, 19, 30).getTime();
    expect(localInputToMs(msToLocalInput(ms))).toBe(ms);
  });

  it("tạo tệp lịch giờ UTC, dài hai giờ, nhắc trước một giờ", () => {
    const ics = eventIcs(
      { id: 40, title: "Tập 3x3 OH, tối thứ Bảy", place: "Quận 1; tầng 2", startsAt: Date.UTC(2026, 11, 21, 12, 30) },
      "CLB Sài Gòn",
      "https://cfopsolver.up.railway.app/community/g/10",
      Date.UTC(2026, 11, 20, 0, 0),
    );
    expect(ics).toContain("DTSTART:20261221T123000Z\r\nDTEND:20261221T143000Z");
    expect(ics).toContain("SUMMARY:Tập 3x3 OH\\, tối thứ Bảy");
    expect(ics).toContain("LOCATION:Quận 1\\; tầng 2");
    expect(ics).toContain("UID:group-event-40@cfopsolver");
    expect(ics).toContain("TRIGGER:-PT1H");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
  });
});
