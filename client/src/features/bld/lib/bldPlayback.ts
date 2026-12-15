import { applyFastMoves, isSolvedAnyOrientation, parseFastMoves, stateFromScramble } from "@/lib/fastCube";
import { flipPairsOf, twistKeyOf, type BldRuntimeCatalogs } from "./bldExecution";
import { cyclePermutation, findCycleAlgorithm } from "./bldCycleSearch";

export type BldPlayback = { moves: string[]; solved: boolean; generated: number };
type Profile = { preferredAlgorithms: Record<string, { algorithm: string }> };
type Kind = "edge" | "corner";

const FACE_LETTERS = ["U", "R", "F", "D", "L", "B"];
const faceOf = (facelet: number) => FACE_LETTERS[Math.floor(facelet / 9)];
const EDGE_SLOTS: readonly (readonly number[])[] = [[1, 46], [3, 37], [5, 10], [7, 19], [12, 23], [14, 48], [16, 32], [21, 41], [25, 28], [30, 43], [34, 52], [39, 50]];
const CORNER_SLOTS: readonly (readonly number[])[] = [[8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51]];
const SLOTS: Record<Kind, readonly (readonly number[])[]> = { edge: EDGE_SLOTS, corner: CORNER_SLOTS };
const BUFFER: Record<Kind, number> = { edge: 7, corner: 0 };
const LETTER_OF_FACELET: Record<Kind, Map<number, string>> = { edge: new Map(), corner: new Map() };
{
  const bases = [0, 36, 18, 9, 45, 27];
  const grids = { corner: [0, 2, 8, 6], edge: [1, 5, 7, 3] };
  (["edge", "corner"] as const).forEach(kind => {
    for (let index = 0; index < 24; index += 1) {
      const facelet = bases[Math.floor(index / 4)] + grids[kind][index % 4];
      LETTER_OF_FACELET[kind].set(facelet, String.fromCharCode(65 + index));
    }
  });
}
const PLAYABLE_MOVE = /^(?:[URFDLB]w?|[urfdlb]|[MESxyz])(?:2'?|'|2)?$/;
const PARITY_SWAP = "R U R' F' R U R' U' R' F R2 U' R' U'"; // đổi chỗ UL↔UR và UFR↔UBR
const FLIP_NAMES = ["UF", "UL", "UB", "UR", "DF", "DL", "DB", "DR", "FR", "FL", "BL", "BR"];
const TWIST_NAMES = ["UFL", "UBL", "UBR", "UFR", "DFL", "DBL", "DBR", "DFR"];

function tokensOf(text: string | undefined): string[] | null {
  const tokens = text?.split(/\s+/).filter(Boolean) ?? [];
  return tokens.length && tokens.every(token => PLAYABLE_MOVE.test(token)) ? tokens : null;
}

const slotIndexOf = (kind: Kind, facelet: number) => SLOTS[kind].findIndex(slot => slot.includes(facelet));
const homeKey = (letters: readonly string[]) => letters.slice().sort().join("");

/** Mô hình một mảnh trên khối: nó đang ở khe nào, đúng chỗ ở đâu. */
function describe(state: string, kind: Kind) {
  const homeBySet = new Map<string, number>();
  SLOTS[kind].forEach((slot, index) => homeBySet.set(homeKey(slot.map(faceOf)), index));
  const target = (facelet: number): number => {
    const slot = SLOTS[kind][slotIndexOf(kind, facelet)];
    const start = slot.indexOf(facelet);
    const ordered = slot.map((_, offset) => slot[(start + offset) % slot.length]);
    const colors = ordered.map(item => state[item]);
    const home = SLOTS[kind][homeBySet.get(homeKey(colors)) as number];
    return home.find(item => faceOf(item) === colors[0]) as number;
  };
  const pieceHome = (index: number) => slotIndexOf(kind, target(SLOTS[kind][index][0]));
  const solvedFacelet = (facelet: number) => target(facelet) === facelet;
  const unsolvedSlot = (index: number) => !SLOTS[kind][index].every(solvedFacelet);
  return { target, pieceHome, solvedFacelet, unsolvedSlot };
}

function slotPermutationParity(state: string, kind: Kind) {
  const { pieceHome } = describe(state, kind);
  const homes = SLOTS[kind].map((_, index) => pieceHome(index));
  const seen = new Set<number>();
  let swaps = 0;
  homes.forEach((_, start) => {
    if (seen.has(start)) return;
    let length = 0;
    for (let at = start; !seen.has(at); at = homes[at]) {
      seen.add(at);
      length += 1;
    }
    swaps += length - 1;
  });
  return swaps % 2;
}

const NO_PLAYABLE_MOVES: string[] = [];

/**
 * Nước đi được phép diễn trên khối 3D: chỉ khi mô phỏng xác nhận chuỗi giải xong khối. Khi tìm công thức dừng sớm
 * (thiếu công thức, thiếu tổ hợp lật/xoay, chạm giới hạn) thì không diễn, tránh trình bày một chuỗi dở dang như lời giải.
 */
export function playableBldMoves(plan: { moves: string[]; solved: boolean } | null | undefined): string[] {
  return plan?.solved && plan.moves.length ? plan.moves : NO_PLAYABLE_MOVES;
}

const CENTER_FACELETS = [4, 13, 22, 31, 40, 49];

/**
 * Xáo trộn BLD của WCA kết thúc bằng wide move hay xoay khối nên tâm không còn ở chỗ chuẩn.
 * Người giải cầm khối nguyên như vậy mà memo theo màu tâm đang thấy (giống bldMemoCheck), nên đổi
 * màu từng sticker sang mặt có tâm cùng màu. Nước đi giải trạng thái đã đổi màu cũng giải khối thật.
 */
export function relativeToCenters(state: string): string {
  const faceOfColor = new Map(CENTER_FACELETS.map((index, face) => [state[index], FACE_LETTERS[face]]));
  if (faceOfColor.size !== 6) return state;
  return Array.from(state, color => faceOfColor.get(color) ?? color).join("");
}

/** Chuỗi nước đi giải khối theo 3-Style: vòng 3 cạnh/góc (kèm parity), rồi flip/twist, kiểm chứng bằng mô phỏng. */
export function planBldPlayback({
  scramble,
  catalogs,
  profile,
}: {
  scramble: string;
  catalogs: BldRuntimeCatalogs;
  profile: Profile;
}): BldPlayback {
  let state = relativeToCenters(stateFromScramble(scramble));
  const moves: string[] = [];
  let generated = 0;
  const apply = (tokens: string[]) => {
    moves.push(...tokens);
    state = applyFastMoves(state, tokens.join(" "));
  };
  const keyOf = (kind: Kind, facelets: readonly number[]) => facelets.map(item => LETTER_OF_FACELET[kind].get(item) as string).join("");
  const algorithmFor = (kind: Kind, facelets: readonly [number, number, number]): string[] | null => {
    const key = keyOf(kind, facelets);
    const preferred = tokensOf(profile.preferredAlgorithms[`${kind}:${key}`]?.algorithm) ?? tokensOf(catalogs[kind][key]);
    if (preferred) return preferred;
    const perm = cyclePermutation(kind, Array.from(key) as [string, string, string]);
    if (new Set(perm).size !== 54) return null;
    const found = findCycleAlgorithm(kind, perm);
    if (found) generated += 1;
    return found;
  };

  const solvePermutation = (kind: Kind) => {
    const buffer = BUFFER[kind];
    const bufferSlot = slotIndexOf(kind, buffer);
    for (let step = 0; step < 40; step += 1) {
      const { target, unsolvedSlot } = describe(state, kind);
      const unsolved = SLOTS[kind].map((_, index) => index).filter(index => index !== bufferSlot && unsolvedSlot(index));
      const first = target(buffer);
      const bufferHome = slotIndexOf(kind, first) === bufferSlot;
      const slotOf = (facelet: number) => slotIndexOf(kind, facelet);
      const candidates: (readonly [number, number, number])[] = [];
      const others = (excluded: number[]) => unsolved.filter(index => !excluded.includes(index)).map(index => SLOTS[kind][index][0]);
      if (!bufferHome) {
        const second = target(first);
        if (slotOf(second) !== bufferSlot && slotOf(second) !== slotOf(first)) candidates.push([buffer, first, second]);
        else others([slotOf(first)]).forEach(extra => candidates.push([buffer, first, extra]));
      }
      for (const index of unsolved)
        for (const facelet of SLOTS[kind][index]) {
          const second = target(facelet);
          if (slotOf(second) !== bufferSlot && slotOf(second) !== index) candidates.push([buffer, facelet, second]);
        }
      let done = false;
      for (const candidate of candidates) {
        const algorithm = algorithmFor(kind, candidate);
        if (!algorithm) continue;
        apply(algorithm);
        done = true;
        break;
      }
      if (!done) return;
    }
  };

  if (slotPermutationParity(state, "edge") !== slotPermutationParity(state, "corner")) throw new Error("illegal cube");
  if (slotPermutationParity(state, "edge") === 1) apply(parseFastMoves(PARITY_SWAP));
  solvePermutation("edge");
  solvePermutation("corner");

  // Flip: ghép các cạnh lật theo thứ tự chuẩn rồi thử từng cặp có trong danh mục.
  const flippedEdges = () => {
    const { solvedFacelet } = describe(state, "edge");
    return EDGE_SLOTS.filter(slot => !slot.every(solvedFacelet)).map(slot => FLIP_NAMES.find(name => homeKey(Array.from(name)) === homeKey(slot.map(faceOf))) as string);
  };
  for (let guard = 0; guard < 6; guard += 1) {
    const flipped = flippedEdges();
    if (flipped.length < 2) break;
    const names = flipped.sort((left, right) => FLIP_NAMES.indexOf(left) - FLIP_NAMES.indexOf(right));
    let applied = false;
    for (let index = 0; index + 1 < names.length && !applied; index += 1)
      for (let other = index + 1; other < names.length && !applied; other += 1) {
        const [pair] = flipPairsOf([names[index], names[other]]);
        const tokens = pair ? tokensOf(profile.preferredAlgorithms[`flip:${pair.key}`]?.algorithm) ?? tokensOf(catalogs.flip[pair.key]) : null;
        if (!tokens) continue;
        const next = applyFastMoves(state, tokens.join(" "));
        if (next === state) continue;
        apply(tokens);
        applied = true;
      }
    if (!applied) break;
  }

  // Twist: thử các hướng xoay cho tập góc lệch cho tới khi danh mục có công thức làm các góc này về đúng.
  const twistedCorners = () => {
    const { solvedFacelet } = describe(state, "corner");
    return CORNER_SLOTS.filter(slot => !slot.every(solvedFacelet)).map(slot => TWIST_NAMES.find(name => homeKey(Array.from(name)) === homeKey(slot.map(faceOf))) as string);
  };
  const twisted = twistedCorners();
  if (twisted.length && twisted.length <= 8) {
    for (let mask = 0; mask < 2 ** twisted.length; mask += 1) {
      const twists = twisted.map((position, index) => ({ position, direction: (mask >> index) & 1 ? ("cw" as const) : ("ccw" as const) }));
      const key = twistKeyOf(twists);
      const tokens = tokensOf(profile.preferredAlgorithms[`twist:${key}`]?.algorithm) ?? tokensOf(catalogs.twist[key]);
      if (!tokens) continue;
      const next = applyFastMoves(state, tokens.join(" "));
      if (twistedCornersAfter(next) === 0) {
        apply(tokens);
        break;
      }
    }
  }
  function twistedCornersAfter(candidate: string) {
    const { solvedFacelet } = describe(candidate, "corner");
    return CORNER_SLOTS.filter(slot => !slot.every(solvedFacelet)).length;
  }
  return { moves: parseFastMoves(moves.join(" ")), solved: isSolvedAnyOrientation(state), generated };
}
