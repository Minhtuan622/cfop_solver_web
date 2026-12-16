import { describe, expect, it } from "vitest";
import { hasEndedAt, hasStartedAt, isRunningAt, isRunningOn, ongoingQueryWindow, recentPastCompetitions, recentPastQueryWindow, venueToday } from "@shared/wcaOngoing";

describe("ongoing competitions", () => {
  it("queries a wide window so multi-day competitions are not missed", () => {
    expect(ongoingQueryWindow("2026-12-11")).toEqual({ start: "2026-11-27", end: "2026-12-25" });
    expect(ongoingQueryWindow("2026-01-05").start).toBe("2025-12-22");
  });

  it("keeps only competitions whose dates include today", () => {
    const today = "2026-12-11";
    expect(isRunningOn({ startDate: "2026-12-10", endDate: "2026-12-12" }, today)).toBe(true);
    expect(isRunningOn({ startDate: "2026-12-11", endDate: "2026-12-11" }, today)).toBe(true);
    expect(isRunningOn({ startDate: "2026-12-12", endDate: "2026-12-13" }, today)).toBe(false);
    expect(isRunningOn({ startDate: "2026-12-08", endDate: "2026-12-10" }, today)).toBe(false);
  });
});

describe("ngày ở nơi tổ chức", () => {
  // 13/12 lúc 01:00 giờ Việt Nam = 12/12 18:00 UTC = 12/12 10:00 ở Los Angeles.
  const now = new Date("2026-12-12T18:00:00Z");
  const viewerToday = "2026-12-13";
  const losAngeles = { startDate: "2026-12-11", endDate: "2026-12-12", longitude: -118.2 };

  it("giữ ngày cuối của giải ở Mỹ cho người xem ở Việt Nam đã sang ngày mới", () => {
    expect(isRunningOn(losAngeles, viewerToday)).toBe(false);
    expect(isRunningAt(losAngeles, now, viewerToday)).toBe(true);
    expect(venueToday(now, -118.2, viewerToday)).toBe("2026-12-12");
  });

  it("chưa coi là bắt đầu khi ở nơi tổ chức còn là hôm trước", () => {
    const tomorrowInLa = { startDate: "2026-12-13", endDate: "2026-12-13", longitude: -118.2 };
    expect(hasStartedAt(tomorrowInLa, now, viewerToday)).toBe(false);
    expect(isRunningAt(tomorrowInLa, now, viewerToday)).toBe(false);
  });

  it("giải ở Việt Nam vẫn theo ngày Việt Nam", () => {
    const hcm = { startDate: "2026-12-13", endDate: "2026-12-13", longitude: 106.7 };
    expect(isRunningAt(hcm, now, viewerToday)).toBe(true);
  });

  it("không có kinh độ thì dùng ngày của người xem", () => {
    expect(venueToday(now, null, viewerToday)).toBe(viewerToday);
    expect(isRunningAt({ startDate: "2026-12-13", endDate: "2026-12-13" }, now, viewerToday)).toBe(true);
  });

  it("kẹp độ lệch trong UTC−12 tới UTC+14", () => {
    expect(venueToday(new Date("2026-12-12T11:00:00Z"), 179.9, "x")).toBe("2026-12-12");
    expect(venueToday(new Date("2026-12-12T11:00:00Z"), -179.9, "x")).toBe("2026-12-11");
  });
});

describe("giải đã kết thúc", () => {
  it("coi giải có ngày cuối trước hôm nay ở nơi tổ chức là đã xong", () => {
    const now = new Date("2026-12-14T03:00:00Z");
    const hcmc = { startDate: "2026-12-12", endDate: "2026-12-13", longitude: 106.7 };
    expect(hasEndedAt(hcmc, now, "2026-12-14")).toBe(true);
    expect(hasEndedAt({ ...hcmc, endDate: "2026-12-14" }, now, "2026-12-14")).toBe(false);
  });

  it("chưa coi là xong khi nơi tổ chức vẫn đang ở ngày cuối", () => {
    // 13/12 01:00 giờ Việt Nam, Los Angeles vẫn là 12/12.
    const now = new Date("2026-12-12T18:00:00Z");
    expect(hasEndedAt({ startDate: "2026-12-11", endDate: "2026-12-12", longitude: -118.2 }, now, "2026-12-13")).toBe(false);
  });
});

describe("giải đã diễn ra gần đây", () => {
  it("lấy một năm khi lọc theo nước, 60 ngày khi xem cả thế giới, dừng ở hôm qua", () => {
    expect(recentPastQueryWindow("2026-12-16", true)).toEqual({ start: "2025-12-16", end: "2026-12-15" });
    expect(recentPastQueryWindow("2026-12-16", false)).toEqual({ start: "2026-10-17", end: "2026-12-15" });
  });

  it("chỉ giữ giải đã xong, bỏ giải bị huỷ, giải mới xong xếp trước", () => {
    const now = new Date("2026-12-16T03:00:00Z");
    const today = "2026-12-16";
    const list = [
      { id: "Old2026", startDate: "2026-03-01", endDate: "2026-03-01", status: "approved" },
      { id: "MasterCube2026", startDate: "2026-12-12", endDate: "2026-12-13", status: "approved" },
      { id: "Cancelled2026", startDate: "2026-11-01", endDate: "2026-11-01", status: "cancelled" },
      { id: "Running2026", startDate: "2026-12-15", endDate: "2026-12-17", status: "approved" },
    ];
    expect(recentPastCompetitions(list, now, today).map(item => item.id)).toEqual(["MasterCube2026", "Old2026"]);
  });
});
