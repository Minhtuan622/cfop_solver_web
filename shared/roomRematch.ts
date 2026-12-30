/** Phòng đấu lại nhận ra được nhờ tên: server đặt tên, client tìm lại đúng theo tên đó. */
export const rematchRoomName = (name: string) => `${name} · Đấu lại`.slice(0, 80);

type Room = { code: string; name: string; hostAccountId: number; status: string; createdAt: Date | string; eventId: string; format: string; maxPlayers: number; multiBlindCubes: number };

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
        // These settings are always copied by createCompetitionRematch.
        room.eventId === source.eventId &&
        room.format === source.format &&
        room.maxPlayers === source.maxPlayers &&
        room.multiBlindCubes === source.multiBlindCubes &&
        new Date(room.createdAt).getTime() >= after
    ) ?? null
  );
}
