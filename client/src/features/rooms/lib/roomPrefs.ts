import { roundFormats, type RoomFormat } from "@/features/competition";
import { isTimerEventId, type TimerEventId } from "@/lib/timerEvents";

const KEY = "cfop-room-create-v1";

export type RoomPrefs = { eventId?: TimerEventId; format?: RoomFormat; maxPlayers?: number };

/** Lựa chọn tạo phòng lần trước; bỏ qua giá trị không còn hợp lệ. */
export function loadRoomPrefs(): RoomPrefs {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
    return {
      eventId: typeof value.eventId === "string" && isTimerEventId(value.eventId) ? value.eventId : undefined,
      format: value.format === "free" || (roundFormats as readonly unknown[]).includes(value.format) ? (value.format as RoomFormat) : undefined,
      maxPlayers: [2, 4, 6, 8, 12, 16].includes(value.maxPlayers as number) ? (value.maxPlayers as number) : undefined,
    };
  } catch {
    return {};
  }
}

export function saveRoomPrefs(prefs: RoomPrefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Trình duyệt chặn bộ nhớ: lần sau dùng mặc định.
  }
}

/** Nhận cả mã phòng lẫn link mời (…/rooms/ABC123) dán vào ô mã. */
export function roomCodeFrom(text: string) {
  const fromLink = text.match(/\/rooms\/([A-Za-z0-9]+)/);
  return (fromLink ? fromLink[1]! : text.trim()).toUpperCase().slice(0, 10);
}
