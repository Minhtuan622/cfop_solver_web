// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { loadRoomPrefs, roomCodeFrom, saveRoomPrefs } from "./roomPrefs";

beforeEach(() => localStorage.clear());

describe("roomPrefs", () => {
  it("lấy mã từ link mời hoặc giữ nguyên mã gõ tay", () => {
    expect(roomCodeFrom("https://example.test/rooms/abc123?x=1")).toBe("ABC123");
    expect(roomCodeFrom(" abc123 ")).toBe("ABC123");
  });

  it("nhớ lựa chọn tạo phòng và bỏ giá trị hỏng", () => {
    saveRoomPrefs({ eventId: "222", format: "free", maxPlayers: 4 });
    expect(loadRoomPrefs()).toEqual({ eventId: "222", format: "free", maxPlayers: 4 });
    localStorage.setItem("cfop-room-create-v1", JSON.stringify({ eventId: "nope", format: "x", maxPlayers: 5 }));
    expect(loadRoomPrefs()).toEqual({ eventId: undefined, format: undefined, maxPlayers: undefined });
  });
});
