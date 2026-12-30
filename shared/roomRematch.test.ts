import { describe, expect, it } from "vitest";
import { findRematch, rematchRoomName } from "./roomRematch";

const source = { code: "AAAA", name: "Tối thứ ba", hostAccountId: 1, eventId: "333", format: "ao5", maxPlayers: 8, multiBlindCubes: 2, status: "finished", createdAt: new Date("2026-12-22T10:00:00Z") };
const next = { ...source, code: "BBBB", name: rematchRoomName(source.name), status: "waiting", createdAt: new Date("2026-12-22T11:00:00Z") };

describe("findRematch", () => {
  it("tìm thấy phòng đấu lại đang mở của cùng chủ phòng", () => {
    expect(findRematch(source, [source, next])).toBe(next);
  });
  it("ignores another room with the rematch name but different copied settings", () => {
    const other = [
      { ...next, code: "CCCC", eventId: "222" },
      { ...next, code: "DDDD", format: "best_of_3" },
      { ...next, code: "EEEE", maxPlayers: 4 },
      { ...next, code: "FFFF", multiBlindCubes: 3 },
    ];
    expect(findRematch(source, other)).toBeNull();
    expect(findRematch(source, [...other, next])).toBe(next);
  });
  it("bỏ qua phòng đã xong, của người khác hoặc cũ hơn", () => {
    expect(findRematch(source, [{ ...next, status: "finished" }, { ...next, hostAccountId: 2 }, { ...next, createdAt: new Date("2026-12-21T10:00:00Z") }])).toBeNull();
  });
});
