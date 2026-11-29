import { createHash } from "node:crypto";
import type { DailyEventId } from "../../shared/dailyChallenge";

/** Bộ sinh số giả ngẫu nhiên có hạt giống (mulberry32), để mọi máy chủ cho cùng một scramble trong ngày. */
function seededRandom(seed: string) {
  const digest = createHash("sha256").update(seed).digest();
  let state = digest.readUInt32LE(0);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const AXIS: Record<string, number> = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };

function cubeMoves(random: () => number, faces: readonly string[], length: number, wide: boolean) {
  const moves: string[] = [];
  const axes: number[] = [];
  while (moves.length < length) {
    const face = faces[Math.floor(random() * faces.length)];
    const axis = AXIS[face];
    if (axes.at(-1) === axis && axes.at(-2) === axis) continue;
    if (moves.length && moves.at(-1)![0] === face) continue;
    const suffix = ["", "2", "'"][Math.floor(random() * 3)];
    const letter = wide && random() < 0.4 ? `${face}w` : face;
    moves.push(letter + suffix);
    axes.push(axis);
  }
  return moves.join(" ");
}

function turnMoves(random: () => number, faces: readonly string[], length: number) {
  const moves: string[] = [];
  while (moves.length < length) {
    const face = faces[Math.floor(random() * faces.length)];
    if (moves.at(-1)?.[0] === face) continue;
    moves.push(face + (random() < 0.5 ? "" : "'"));
  }
  return moves;
}

/** Scramble cố định theo (ngày, event). Dùng chuỗi nước ngẫu nhiên có hạt giống, không phải trạng thái ngẫu nhiên chuẩn WCA. */
export function dailyScramble(dateKey: string, eventId: DailyEventId): string {
  const random = seededRandom(`cfop-daily:${dateKey}:${eventId}`);
  switch (eventId) {
    case "222":
      return cubeMoves(random, ["U", "R", "F"], 11, false);
    case "333":
    case "333oh":
      return cubeMoves(random, ["U", "R", "F", "D", "L", "B"], 20, false);
    case "444":
      return cubeMoves(random, ["U", "R", "F", "D", "L", "B"], 40, true);
    case "pyram": {
      const body = turnMoves(random, ["U", "L", "R", "B"], 11).join(" ");
      const tips = ["u", "l", "r", "b"].filter(() => random() < 0.5).map(tip => tip + (random() < 0.5 ? "" : "'"));
      return [body, ...tips].join(" ");
    }
    case "skewb":
      return turnMoves(random, ["U", "R", "L", "B"], 11).join(" ");
  }
}
