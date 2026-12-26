import { describe, expect, it } from "vitest";
import { MAX_EVENT_POINTS, podiumBadges, podiumLockAt, scorePodium, type PodiumPlace } from "../shared/podium";
import { livePodium, officialPodium } from "./services/podium";
import { finalRounds } from "./services/wca/live";

const person = (name: string, wcaId: string | null = null) => ({ name, wcaId });
const podium: PodiumPlace[] = [
  { name: "An", wcaId: "2020NGUY01", position: 1 },
  { name: "Bình", wcaId: "2021TRAN01", position: 2 },
  { name: "Chi", wcaId: null, position: 3 },
];

describe("chấm dự đoán podium", () => {
  it("trúng trọn thì được điểm tối đa và tính là trúng trọn", () => {
    expect(scorePodium([person("An", "2020NGUY01"), person("Bình", "2021TRAN01"), person("chi ")], podium)).toEqual({
      points: MAX_EVENT_POINTS,
      perfect: true,
    });
  });

  it("đúng người sai hạng được ít điểm hơn, người ngoài podium không có điểm", () => {
    expect(scorePodium([person("Bình", "2021TRAN01"), person("An", "2020NGUY01"), person("Dũng")], podium)).toEqual({ points: 2, perfect: false });
  });

  it("trùng tên nhưng khác WCA ID là hai người", () => {
    expect(scorePodium([person("An", "2019OTHE01"), person("Dũng"), person("Em")], podium).points).toBe(0);
  });

  it("đồng hạng nhất: chọn ai trong hai người ở ô hạng nhất cũng đúng", () => {
    const tied: PodiumPlace[] = [{ ...podium[0] }, { ...podium[1], position: 1 }, { ...podium[2] }];
    expect(scorePodium([person("Bình", "2021TRAN01"), person("Dũng"), person("Chi")], tied).points).toBe(6);
  });

  it("danh hiệu theo tổng điểm và số lần trúng trọn", () => {
    expect(podiumBadges({ points: 0, perfect: 0 })).toEqual([]);
    expect(podiumBadges({ points: 30, perfect: 1 })).toEqual([{ badge: "sharp", count: 30 }, { badge: "perfect", count: 1 }]);
    expect(podiumBadges({ points: 120, perfect: 0 })).toEqual([{ badge: "seer", count: 120 }]);
  });
});

describe("giờ khoá dự đoán", () => {
  it("khoá lúc vòng đầu tiên bắt đầu, bỏ qua mục không phải vòng thi", () => {
    const activities = [
      { code: "other-registration", startTime: "2027-03-06T00:00:00Z" },
      { code: "333-r1", startTime: "2027-03-06T02:30:00Z" },
      { code: "222-r1", startTime: "2027-03-06T01:30:00Z" },
    ];
    expect(podiumLockAt("2027-03-06", activities)).toBe(Date.parse("2027-03-06T01:30:00Z"));
  });

  it("chưa có lịch thì khoá từ 0 giờ Việt Nam ngày khai mạc", () => {
    expect(podiumLockAt("2027-03-06", [])).toBe(Date.parse("2027-03-05T17:00:00Z"));
  });
});

describe("đọc podium thật", () => {
  it("lấy vòng số lớn nhất của mỗi nội dung và chỉ tính xong khi WCA Live báo xong", () => {
    const raw = {
      competitionEvents: [
        { event: { id: "333" }, rounds: [{ id: "2", number: 2, finished: true, active: false }, { id: "1", number: 1, finished: true }] },
        { event: { id: "222" }, rounds: [{ id: "3", number: 1, open: true, finished: false }] },
      ],
    };
    expect(finalRounds(raw)).toEqual([
      { eventId: "333", roundId: "2", finished: true },
      { eventId: "222", roundId: "3", finished: false },
    ]);
  });

  it("WCA Live: bỏ người ngoài top 3 và người toàn DNF", () => {
    const row = (name: string, position: number | null, best: string | null) => ({
      name, position, best, countryIso2: "VN", attempts: [], average: null, singleRecord: null, averageRecord: null, advancing: false, advancingQuestionable: false,
    });
    expect(livePodium([row("An", 1, "6.10"), row("Bình", 2, "7.00"), row("Chi", 3, "DNF"), row("Dũng", 4, "8.00")]).map(place => place.name)).toEqual(["An", "Bình"]);
  });

  it("kết quả chính thức: chỉ vòng chung kết có lượt thành công", () => {
    const row = (name: string, pos: number, best: number) => ({ name, pos, best, wcaId: null, countryIso2: "VN", average: null, attempts: [], singleRecord: null, averageRecord: null });
    const results = {
      resultCount: 3,
      events: [{ eventId: "333", rounds: [
        { roundTypeId: "1", formatId: "a", rows: [row("Vòng loại", 1, 500)] },
        { roundTypeId: "f", formatId: "a", rows: [row("An", 1, 600), row("Bình", 2, 700), row("Chi", 3, -1)] },
      ] }],
    };
    expect(officialPodium(results, "333").map(place => place.name)).toEqual(["An", "Bình"]);
    expect(officialPodium(results, "222")).toEqual([]);
  });
});
