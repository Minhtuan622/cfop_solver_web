/** Phòng đấu lại nhận ra được nhờ tên: server đặt tên, client tìm lại đúng theo tên đó. */
export const rematchRoomName = (name: string) => `${name} · Đấu lại`.slice(0, 80);

type Room = { code: string; name: string; hostAccountId: number; status: string; createdAt: Date | string };

/** Phòng đấu lại còn đang mở của một phòng đã xong, trong số các phòng của tôi. */
export function findRematch<T extends Room>(source: Room, mine: readonly T[]): T | null {
  const after = new Date(source.createdAt).getTime();
  return (
    mine.find(
      room =>
        room.code !== source.code &&
        room.hostAccountId === source.hostAccountId &&
        room.status !== "finished" &&
        room.name === rematchRoomName(source.name) &&
        new Date(room.createdAt).getTime() >= after
    ) ?? null
  );
}
