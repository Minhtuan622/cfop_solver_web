/**
 * Tìm chuỗi nước ngắn nhất để mặt U của khối 3x3 (đang ở trạng thái giải xong) ra đúng 9 ô màu mong muốn.
 * Chỉ quan tâm mặt trên nên chỉ cần theo dõi 4 ô góc và 4 ô cạnh: dùng IDA* với hai bảng khoảng cách
 * (góc, cạnh), chạy ngay trên máy trong chớp mắt, không cần bộ giải lớn.
 */
export const FACES = ["U", "R", "F", "D", "L", "B"] as const;
export type Face = (typeof FACES)[number];

type Vec = readonly [number, number, number];
type Sticker = { at: Vec; normal: Vec };

const NORMALS: Record<Face, Vec> = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const keyOf = (s: Sticker) => `${s.at.join(",")}|${s.normal.join(",")}`;

/** Xoay -90° quanh trục `axis`, tức theo chiều kim đồng hồ khi nhìn từ mặt đó. */
function turn(v: Vec, axis: Vec): Vec {
  const side = cross(axis, v);
  const along = dot(axis, v);
  return [axis[0] * along - side[0] + 0, axis[1] * along - side[1] + 0, axis[2] * along - side[2] + 0];
}

/** Ô của một loại mảnh: góc có 3 toạ độ khác 0, cạnh có 2. */
function stickersOf(nonZero: 2 | 3): Sticker[] {
  const list: Sticker[] = [];
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1])
      for (const z of [-1, 0, 1]) {
        const at: Vec = [x, y, z];
        if (at.filter(value => value !== 0).length !== nonZero) continue;
        for (const face of FACES) if (dot(at, NORMALS[face]) === 1) list.push({ at, normal: NORMALS[face] });
      }
  return list;
}

export const MOVE_NAMES: readonly string[] = FACES.flatMap(face => [face, `${face}2`, `${face}'`]);

function moveTables(stickers: readonly Sticker[]): Uint8Array[] {
  const index = new Map(stickers.map((sticker, i) => [keyOf(sticker), i]));
  return FACES.flatMap(face => {
    const axis = NORMALS[face];
    const quarter = Uint8Array.from(stickers, (sticker, i) =>
      dot(sticker.at, axis) === 1 ? index.get(keyOf({ at: turn(sticker.at, axis), normal: turn(sticker.normal, axis) }))! : i,
    );
    const half = quarter.map(to => quarter[to]!);
    const back = half.map(to => quarter[to]!);
    return [quarter, half, back];
  });
}

type Orbit = { stickers: Sticker[]; moves: Uint8Array[]; face: Face[]; cubie: number[]; top: number[] };

const faceOfNormal = (normal: Vec) => FACES.find(face => dot(NORMALS[face], normal) === 1)!;

/** Vị trí ô trên mặt U nhìn từ trên xuống, F quay về phía người cầm: hàng 0 là phía sau. */
const topCell = (at: Vec) => (at[2] + 1) * 3 + (at[0] + 1);

function orbit(nonZero: 2 | 3): Orbit {
  const stickers = stickersOf(nonZero);
  const cubies = new Map<string, number>();
  return {
    stickers,
    moves: moveTables(stickers),
    face: stickers.map(sticker => faceOfNormal(sticker.normal)),
    cubie: stickers.map(sticker => {
      const id = sticker.at.join(",");
      if (!cubies.has(id)) cubies.set(id, cubies.size);
      return cubies.get(id)!;
    }),
    top: stickers
      .map((sticker, i) => ({ i, sticker }))
      .filter(item => item.sticker.normal[1] === 1)
      .sort((a, b) => topCell(a.sticker.at) - topCell(b.sticker.at))
      .map(item => item.i),
  };
}

let cached: { corners: Orbit; edges: Orbit } | null = null;
const orbits = () => (cached ??= { corners: orbit(3), edges: orbit(2) });

const pack = (p: ArrayLike<number>) => p[0]! + 24 * (p[1]! + 24 * (p[2]! + 24 * p[3]!));

/** Số nước ít nhất từ mỗi bộ 4 vị trí tới một bộ có đúng màu mong muốn (tìm theo chiều rộng từ đích). */
function distanceTable(kind: Orbit, colors: readonly Face[]): Int8Array {
  const table = new Int8Array(24 ** 4).fill(-1);
  let frontier: number[] = [];
  const choose = (chosen: number[]) => {
    if (chosen.length === 4) {
      const id = pack(chosen);
      table[id] = 0;
      frontier.push(id);
      return;
    }
    for (let i = 0; i < 24; i += 1) {
      if (kind.face[i] !== colors[chosen.length]) continue;
      if (chosen.some(other => kind.cubie[other] === kind.cubie[i])) continue;
      choose([...chosen, i]);
    }
  };
  choose([]);
  for (let depth = 1; frontier.length; depth += 1) {
    const next: number[] = [];
    for (const id of frontier) {
      const a = id % 24;
      const b = Math.floor(id / 24) % 24;
      const c = Math.floor(id / 576) % 24;
      const d = Math.floor(id / 13824);
      for (const move of kind.moves) {
        const to = move[a]! + 24 * (move[b]! + 24 * (move[c]! + 24 * move[d]!));
        if (table[to] !== -1) continue;
        table[to] = depth;
        next.push(to);
      }
    }
    frontier = next;
  }
  return table;
}

const invertName = (name: string) => (name.endsWith("2") ? name : name.endsWith("'") ? name.slice(0, -1) : `${name}'`);

const MAX_DEPTH = 16;

/**
 * `target` là màu 9 ô mặt U (hàng 0 phía sau), mỗi màu ghi bằng tên mặt của khối đã giải. Ô giữa luôn là "U".
 * Trả về các nước để làm từ khối đã giải; mảng rỗng nghĩa là không cần xoay.
 */
export function solveFace(target: readonly Face[]): string[] {
  if (target.length !== 9 || target[4] !== "U") throw new Error("face");
  const { corners, edges } = orbits();
  const cornerColors = [0, 2, 6, 8].map(cell => target[cell]!);
  const edgeColors = [1, 3, 5, 7].map(cell => target[cell]!);
  const cornerTable = distanceTable(corners, cornerColors);
  const edgeTable = distanceTable(edges, edgeColors);
  // Đi ngược: theo dõi 8 ô của mặt U lùi dần về khối đã giải, rồi đảo chuỗi lại.
  const path: number[] = [];

  const search = (c: number[], e: number[], left: number, last: number): boolean => {
    const need = Math.max(cornerTable[pack(c)]!, edgeTable[pack(e)]!);
    if (need === 0 && left === 0) return true;
    if (need > left || left === 0) return false;
    for (let move = 0; move < 18; move += 1) {
      const face = Math.floor(move / 3);
      // Không xoay một mặt hai lần liền; hai mặt đối nhau chỉ thử theo một thứ tự.
      if (face === last || face === last - 3) continue;
      const cm = corners.moves[move]!;
      const em = edges.moves[move]!;
      path.push(move);
      if (search([cm[c[0]!]!, cm[c[1]!]!, cm[c[2]!]!, cm[c[3]!]!], [em[e[0]!]!, em[e[1]!]!, em[e[2]!]!, em[e[3]!]!], left - 1, face)) return true;
      path.pop();
    }
    return false;
  };

  const startCorners = corners.top;
  const startEdges = edges.top;
  for (let depth = 0; depth <= MAX_DEPTH; depth += 1) {
    if (search(startCorners, startEdges, depth, -9)) return path.map(move => invertName(MOVE_NAMES[move]!)).reverse();
  }
  throw new Error("face");
}

/** Làm các nước trên khối đã giải rồi đọc 9 ô mặt U, để kiểm lại lời giải. */
export function faceAfter(moves: readonly string[]): Face[] {
  const { corners, edges } = orbits();
  const result: Face[] = Array.from({ length: 9 }, () => "U" as Face);
  for (const kind of [corners, edges]) {
    let colors: Face[] = [...kind.face];
    for (const name of moves) {
      const table = kind.moves[MOVE_NAMES.indexOf(name)]!;
      const next: Face[] = [...colors];
      colors.forEach((color, from) => (next[table[from]!] = color));
      colors = next;
    }
    for (const i of kind.top) result[topCell(kind.stickers[i]!.at)] = colors[i]!;
  }
  return result;
}
