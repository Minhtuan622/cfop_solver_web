import { nxnMovePerm, nxnStickerAt } from "@/lib/nxnCube";

/**
 * Mô hình nhãn dán cho khối N×N (N ≥ 4) dùng chung cho các bộ giải 5×5 trở lên: nhận ra tự động
 * "orbit" của từng loại mảnh (góc, từng loại wing, cạnh giữa, từng loại tâm) bằng cách gộp các mảnh có
 * thể đổi chỗ cho nhau qua mọi nước đi, nên không phải gắn cứng theo N.
 */

export type Perm = Uint16Array;
export type CubeState = Uint8Array;

export const FACE_LETTERS = "URFDLB";
const FACE_ORDER = "UDFBRL";
export const faceIndexOfLetter = (letter: string) => FACE_LETTERS.indexOf(letter);

export type OrbitKind = "corner" | "edge" | "center";

export type Orbit = {
  index: number;
  kind: OrbitKind;
  /** Nhãn: corner, wing1.., midge, fixed, center:<toạ độ>. */
  label: string;
  /** Các mảnh (cubie) của orbit, mỗi mảnh là danh sách nhãn dán. */
  pieces: number[][];
  /** Cạnh: wing có chiều cố định (không lật tại chỗ được), nên nhận ra bằng cặp màu có thứ tự. */
  chiral: boolean;
  /** Cạnh: hai nhãn dán theo thứ tự cố định (chiral) hoặc theo thứ tự mặt (không chiral). */
  edgeOrder: [number, number][];
  /** Góc: nhãn dán kế tiếp theo chiều vòng quanh góc. */
  succ: Int16Array | null;
  /** Nhãn dán tham chiếu của mỗi mảnh (U/D cho góc, mặt đầu theo thứ tự UDFBRL cho cạnh). */
  ref: number[];
};

export type CubeModel = {
  n: number;
  size: number;
  orbits: Orbit[];
  orbitOf: Int16Array;
  idOf: Int16Array;
  perm(token: string): Perm;
  compose(tokens: readonly string[]): Perm;
  apply(state: CubeState, tokens: readonly string[]): CubeState;
  applyPerm(state: CubeState, perm: Perm): CubeState;
  solved(): CubeState;
  faceOf(sticker: number): number;
  fixedCenters: number[];
  /** Mặt (0..5) và toạ độ nhân đôi của nhãn dán. */
  position(sticker: number): readonly [number, number, number];
  orbitByLabel(label: string): Orbit;
  corner: Orbit;
  name(orbit: Orbit, id: number): string;
};

export function inversePerm(perm: Perm): Perm {
  const inverse = new Uint16Array(perm.length);
  for (let i = 0; i < perm.length; i += 1) inverse[perm[i]!] = i;
  return inverse;
}

const models = new Map<number, CubeModel>();

export function getCubeModel(n: number): CubeModel {
  const cached = models.get(n);
  if (cached) return cached;
  const model = buildModel(n);
  models.set(n, model);
  return model;
}

function buildModel(n: number): CubeModel {
  const size = 6 * n * n;
  const faceOf = (sticker: number) => Math.floor(sticker / (n * n));
  const permCache = new Map<string, Perm>();
  const perm = (token: string): Perm => {
    let found = permCache.get(token);
    if (!found) {
      const raw = nxnMovePerm(n, token);
      if (!raw) throw new Error(`Nước đi không hợp lệ: ${token}`);
      found = Uint16Array.from(raw);
      permCache.set(token, found);
    }
    return found;
  };
  const applyPerm = (state: CubeState, p: Perm): CubeState => {
    const out = new Uint8Array(size);
    for (let i = 0; i < size; i += 1) out[p[i]!] = state[i]!;
    return out;
  };
  const apply = (state: CubeState, tokens: readonly string[]) => {
    let current = state;
    for (const token of tokens) current = applyPerm(current, perm(token));
    return current;
  };
  const compose = (tokens: readonly string[]) => {
    let total = Uint16Array.from({ length: size }, (_, i) => i);
    for (const token of tokens) {
      const p = perm(token);
      total = total.map(destination => p[destination]!);
    }
    return total;
  };
  const solved = () => Uint8Array.from({ length: size }, (_, i) => faceOf(i));

  // Gom nhãn dán thành mảnh theo vị trí.
  const positions: (readonly [number, number, number])[] = [];
  const byPosition = new Map<string, number[]>();
  for (let sticker = 0; sticker < size; sticker += 1) {
    const { position } = nxnStickerAt(n, sticker);
    positions.push(position);
    const key = position.join(",");
    byPosition.set(key, [...(byPosition.get(key) ?? []), sticker]);
  }
  const cubies = [...byPosition.values()].map(stickers => [...stickers].sort((a, b) => a - b));
  const cubieOf = new Int32Array(size);
  cubies.forEach((stickers, index) => stickers.forEach(sticker => (cubieOf[sticker] = index)));

  // Orbit: gộp cubie qua mọi nước đi.
  const generators: Perm[] = [];
  for (const face of "RUFLDB") for (const suffix of ["", "'", "2"]) generators.push(perm(`${face}${suffix}`));
  for (const face of "RUF")
    for (let depth = 2; depth < n; depth += 1) generators.push(perm(`${depth}${face}`));
  const parent = Array.from({ length: cubies.length }, (_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x]!)));
  for (const generator of generators)
    cubies.forEach((stickers, index) => {
      const target = cubieOf[generator[stickers[0]!]!]!;
      parent[find(index)] = find(target);
    });
  const groups = new Map<number, number[]>();
  cubies.forEach((_, index) => groups.set(find(index), [...(groups.get(find(index)) ?? []), index]));
  const orbitCubies = [...groups.values()]
    .map(list => list.sort((a, b) => a - b))
    .sort(
      (a, b) =>
        cubies[b[0]!]!.length - cubies[a[0]!]!.length || a[0]! - b[0]!
    );

  const orbitOf = new Int16Array(size).fill(-1);
  const idOf = new Int16Array(size).fill(-1);
  const orbits: Orbit[] = orbitCubies.map((list, index) => {
    const pieces = list.map(cubie => cubies[cubie]!);
    pieces.forEach((stickers, id) =>
      stickers.forEach(sticker => {
        orbitOf[sticker] = index;
        idOf[sticker] = id;
      })
    );
    const count = pieces[0]!.length;
    const kind: OrbitKind = count === 3 ? "corner" : count === 2 ? "edge" : "center";
    return {
      index,
      kind,
      label: "",
      pieces,
      chiral: false,
      edgeOrder: [],
      succ: null,
      ref: [],
    };
  });

  // Nhãn và các thuộc tính theo loại.
  const coord = (sticker: number) => positions[sticker]!;
  const wingRanks: number[] = [];
  for (const orbit of orbits) {
    if (orbit.kind === "corner") orbit.label = "corner";
    else if (orbit.kind === "edge") {
      const position = coord(orbit.pieces[0]![0]!);
      const along = Math.min(...position.map(value => Math.abs(value)));
      orbit.label = along === 0 ? "midge" : `wing${along}`;
      if (along !== 0) wingRanks.push(along);
    } else {
      const position = coord(orbit.pieces[0]![0]!);
      const inFace = [...position].map(value => Math.abs(value)).sort((a, b) => a - b).slice(0, 2);
      orbit.label = orbit.pieces.length === 6 ? "fixed" : `center:${inFace.join(",")}`;
    }
  }
  const used = new Map<string, number>();
  for (const orbit of orbits) {
    const seen = used.get(orbit.label) ?? 0;
    used.set(orbit.label, seen + 1);
    if (seen) orbit.label = `${orbit.label}#${seen + 1}`;
  }

  const gens = generators;
  for (const orbit of orbits) {
    if (orbit.kind === "edge") {
      // Thử gán thứ tự cứng cho hai nhãn dán bằng lan truyền; không nhất quán thì cạnh lật được tại chỗ.
      const order = new Map<number, [number, number]>();
      const first = orbit.pieces[0]!;
      order.set(0, [first[0]!, first[1]!]);
      const queue = [0];
      let consistent = true;
      while (queue.length && consistent) {
        const id = queue.shift()!;
        const [a, b] = order.get(id)!;
        for (const generator of gens) {
          const na = generator[a]!;
          const nb = generator[b]!;
          if (orbitOf[na] !== orbit.index) continue;
          const target = idOf[na]!;
          const known = order.get(target);
          if (known) {
            if (known[0] !== na || known[1] !== nb) {
              consistent = false;
              break;
            }
          } else {
            order.set(target, [na, nb]);
            queue.push(target);
          }
        }
      }
      orbit.chiral = consistent && order.size === orbit.pieces.length;
      orbit.edgeOrder = orbit.pieces.map((stickers, id) => {
        const given = order.get(id);
        if (orbit.chiral && given) return given;
        const sorted = [...stickers].sort(
          (a, b) => FACE_ORDER.indexOf(FACE_LETTERS[faceOf(a)]!) - FACE_ORDER.indexOf(FACE_LETTERS[faceOf(b)]!)
        );
        return [sorted[0]!, sorted[1]!] as [number, number];
      });
      orbit.ref = orbit.edgeOrder.map(([a]) => a);
    } else if (orbit.kind === "corner") {
      const succ = new Int16Array(size).fill(-1);
      const done = new Uint8Array(orbit.pieces.length);
      const first = orbit.pieces[0]!;
      succ[first[0]!] = first[1]!;
      succ[first[1]!] = first[2]!;
      succ[first[2]!] = first[0]!;
      done[0] = 1;
      const queue = [0];
      while (queue.length) {
        const id = queue.shift()!;
        const stickers = orbit.pieces[id]!;
        for (const generator of gens) {
          const target = idOf[generator[stickers[0]!]!]!;
          if (orbitOf[generator[stickers[0]!]!] !== orbit.index || target === id) continue;
          for (const sticker of stickers) {
            const image = generator[sticker]!;
            const imageNext = generator[succ[sticker]!]!;
            if (done[target]) {
              if (succ[image] !== imageNext) throw new Error("Chiều vòng quanh góc không nhất quán");
            } else succ[image] = imageNext;
          }
          if (!done[target]) {
            done[target] = 1;
            queue.push(target);
          }
        }
      }
      orbit.succ = succ;
      orbit.ref = orbit.pieces.map(
        stickers => stickers.find(sticker => faceOf(sticker) === 0 || faceOf(sticker) === 3)!
      );
    } else orbit.ref = orbit.pieces.map(stickers => stickers[0]!);
  }

  const faceDirection: [number, number][] = [...FACE_LETTERS].map((_, face) => {
    const sticker = face * n * n + (n >> 1) * n + (n >> 1);
    const position = coord(sticker);
    const axis = position.findIndex(value => Math.abs(value) === n - 1);
    return [axis, Math.sign(position[axis]!)];
  });
  const faceAt = (axis: number, sign: number) =>
    FACE_LETTERS[faceDirection.findIndex(([a, s]) => a === axis && s === sign)]!;
  const byFaceOrder = (letters: string[]) =>
    [...letters].sort((a, b) => FACE_ORDER.indexOf(a) - FACE_ORDER.indexOf(b)).join("");

  const name = (orbit: Orbit, id: number) => {
    const stickers = orbit.pieces[id]!;
    const position = coord(stickers[0]!);
    if (orbit.kind === "corner") return byFaceOrder(stickers.map(sticker => FACE_LETTERS[faceOf(sticker)]!));
    if (orbit.kind === "edge") {
      const faces = stickers.map(sticker => FACE_LETTERS[faceOf(sticker)]!);
      const along = position.findIndex(value => Math.abs(value) !== n - 1);
      const base = byFaceOrder(faces);
      return position[along] === 0 ? base : `${base}${faceAt(along, Math.sign(position[along]!)).toLowerCase()}`;
    }
    const face = FACE_LETTERS[faceOf(stickers[0]!)]!;
    const faceAxis = position.findIndex(value => Math.abs(value) === n - 1);
    const sides = [0, 1, 2]
      .filter(axis => axis !== faceAxis && position[axis] !== 0)
      .map(axis => faceAt(axis, Math.sign(position[axis]!)));
    return `${face}${byFaceOrder(sides).toLowerCase()}`;
  };

  const fixedOrbit = orbits.find(orbit => orbit.label === "fixed");
  const fixedCenters = fixedOrbit ? fixedOrbit.pieces.map(stickers => stickers[0]!) : [];
  const corner = orbits.find(orbit => orbit.kind === "corner")!;

  return {
    n,
    size,
    orbits,
    orbitOf,
    idOf,
    perm,
    compose,
    apply,
    applyPerm,
    solved,
    faceOf,
    fixedCenters,
    position: coord,
    orbitByLabel: (label: string) => {
      const found = orbits.find(orbit => orbit.label === label);
      if (!found) throw new Error(`Không có orbit ${label}`);
      return found;
    },
    corner,
    name,
  };
}

// --- Nhận ra mảnh từ màu ----------------------------------------------------------------------------------

/** home[id] = vị trí đúng của mảnh đang ở id (chỉ cho góc và cạnh). Ném lỗi nếu màu không hợp lệ. */
export function pieceHomes(model: CubeModel, orbit: Orbit, state: CubeState): number[] {
  const solvedColors = (sticker: number) => model.faceOf(sticker);
  if (orbit.kind === "corner") {
    const keyToHome = new Map(orbit.pieces.map((stickers, id) => [stickers.map(solvedColors).sort().join(""), id]));
    return orbit.pieces.map(stickers => {
      const home = keyToHome.get(stickers.map(sticker => state[sticker]!).sort().join(""));
      if (home === undefined) throw new Error("Trạng thái không hợp lệ (góc)");
      return home;
    });
  }
  if (orbit.kind !== "edge") throw new Error("pieceHomes chỉ cho góc và cạnh");
  const table = new Map<string, number>();
  orbit.edgeOrder.forEach(([a, b], id) => {
    const colors = [solvedColors(a), solvedColors(b)];
    table.set(orbit.chiral ? colors.join(",") : [...colors].sort().join(","), id);
  });
  return orbit.edgeOrder.map(([a, b]) => {
    const colors = [state[a]!, state[b]!];
    const home = table.get(orbit.chiral ? colors.join(",") : [...colors].sort().join(","));
    if (home === undefined) throw new Error("Trạng thái không hợp lệ (cạnh)");
    return home;
  });
}

/** Xoắn (góc) hoặc lật (cạnh giữa) của mảnh ở vị trí `id` (0..2 cho góc, 0..1 cho cạnh) khi đã về đúng chỗ `home`. */
export function pieceTwist(model: CubeModel, orbit: Orbit, state: CubeState, id: number, home: number): number {
  const stickers = orbit.pieces[id]!;
  if (orbit.kind === "corner") {
    const refColor = model.faceOf(orbit.ref[home]!);
    const at = stickers.find(sticker => state[sticker] === refColor)!;
    let sticker = orbit.ref[id]!;
    for (let k = 0; k < 3; k += 1) {
      if (sticker === at) return k;
      sticker = orbit.succ![sticker]!;
    }
    return 0;
  }
  const refColor = model.faceOf(orbit.ref[home]!);
  return state[orbit.ref[id]!] === refColor ? 0 : 1;
}

/** Xoay cả khối (x, y, z) để sáu tâm cố định về đúng mặt. Trả về dãy nước xoay (rỗng nếu đã đúng). */
export function rotationToFixedCenters(model: CubeModel, state: CubeState): string[] {
  if (!model.fixedCenters.length) return rotationToCornerHome(model, state);
  return rotationUntil(model, state, s => model.fixedCenters.every(sticker => s[sticker] === model.faceOf(sticker)));
}

/**
 * Khối chẵn không có tâm cố định: xoay cả khối để mảnh góc D-L-B về đúng chỗ và đúng hướng, khi đó màu mỗi mặt
 * được xác định bởi góc này.
 */
export function rotationToCornerHome(model: CubeModel, state: CubeState): string[] {
  const faces = (piece: number[]) => piece.map(sticker => model.faceOf(sticker)).sort((a, b) => a - b).join("");
  const target = [3, 4, 5].join("");
  const home = model.corner.pieces.find(piece => faces(piece) === target);
  if (!home) throw new Error("Không có góc DLB");
  return rotationUntil(model, state, s => home.every(sticker => s[sticker] === model.faceOf(sticker)));
}

function rotationUntil(model: CubeModel, state: CubeState, done: (s: CubeState) => boolean): string[] {
  if (done(state)) return [];
  const rotations = ["x", "x'", "x2", "y", "y'", "y2", "z", "z'", "z2"];
  let frontier: { state: CubeState; path: string[] }[] = [{ state, path: [] }];
  const seen = new Set([state.join("")]);
  for (let depth = 1; depth <= 3; depth += 1) {
    const next: typeof frontier = [];
    for (const node of frontier)
      for (const move of rotations) {
        const moved = model.applyPerm(node.state, model.perm(move));
        const key = moved.join("");
        if (seen.has(key)) continue;
        seen.add(key);
        const path = [...node.path, move];
        if (done(moved)) return path;
        next.push({ state: moved, path });
      }
    frontier = next;
  }
  throw new Error("Không xoay được khối về hướng chuẩn");
}
