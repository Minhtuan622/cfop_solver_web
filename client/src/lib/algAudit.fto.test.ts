import { describe, expect, it } from "vitest";
import { buildFto } from "../../../scripts/fto-model.mts";
import { FTO_2_LOOK_L3T_CASES } from "@/features/fto2LookL3t/lib/l2tData";
import { FTO_L3T_CASES } from "@/features/ftoL3t/lib/l3tData";

type Vec = number[];
type Sticker = { c: Vec; n: Vec };

const { names, stickers, N } = buildFto() as { names: string[]; stickers: Sticker[]; N: Record<string, Vec> };
const dot = (a: Vec, b: Vec) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const cross = (a: Vec, b: Vec) => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
const near = (a: Vec, b: Vec) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!) < 1e-6;
const find = (c: Vec, n: Vec) => stickers.findIndex(s => near(s.c, c) && dot(s.n, n) > 0.99);
const faceDistance = dot(stickers[0]!.c, stickers[0]!.n);

/** Mảng hoán vị: ô i sau khi xoay lấy màu từ ô perm[i]. */
function turn(face: string, wide: boolean): number[] {
  const axis = N[face]!;
  const angle = (-2 * Math.PI) / 3;
  const rotate = (v: Vec) => {
    const across = cross(axis, v);
    return v.map((x, i) => x * Math.cos(angle) + across[i]! * Math.sin(angle) + axis[i]! * dot(axis, v) * (1 - Math.cos(angle)));
  };
  const perm = stickers.map((_, i) => i);
  stickers.forEach((s, i) => {
    if (dot(s.c, axis) > (wide ? -1 : 1) * (faceDistance / 3)) perm[find(rotate(s.c), rotate(s.n))] = i;
  });
  return perm;
}

/** Xoay cả khối đưa mặt a tới chỗ mặt toA, mặt b tới chỗ mặt toB. */
function regrip(a: string, b: string, toA: string, toB: string): number[] {
  const basis = (x: Vec, y: Vec) => {
    const across = y.map((v, i) => v - x[i]! * dot(x, y));
    const e = across.map(v => v / Math.hypot(...across));
    return [x, e, cross(x, e)];
  };
  const from = basis(N[a]!, N[b]!);
  const to = basis(N[toA]!, N[toB]!);
  const rotate = (v: Vec) => [0, 1, 2].map(i => [0, 1, 2].reduce((sum, k) => sum + to[k]![i]! * dot(from[k]!, v), 0));
  const perm: number[] = [];
  stickers.forEach((s, i) => {
    perm[find(rotate(s.c), rotate(s.n))] = i;
  });
  return perm;
}

/** Tên mặt trong sheet → mặt của mô hình vẽ hình. */
const FACE: Record<string, string> = { U: "L", D: "BR", R: "B", BL: "F", F: "U", B: "D", L: "R", BR: "BL" };

function apply(state: string, algorithm: string): string {
  return algorithm.split(" ").reduce((current, token) => {
    const rotation = token.match(/^\{(\w+),(\w+)\}$/);
    const move = token.match(/^(BL|BR|[UDFBLRr])(2?)('?)$/);
    if (!rotation && !move) throw new Error(`Không đọc được "${token}"`);
    const perm = rotation
      ? regrip(FACE[rotation[1]!]!, FACE[rotation[2]!]!, FACE.U!, FACE.F!)
      : turn(FACE[move![1] === "r" ? "R" : move![1]!]!, move![1] === "r");
    const times = move ? ((((move[2] ? 2 : 1) * (move[3] ? -1 : 1)) % 3) + 3) % 3 : 1;
    let next = current;
    for (let k = 0; k < times; k++) next = perm.map(from => next[from]).join("");
    return next;
  }, state);
}

const solved = (state: string) => names.every((_, face) => new Set(state.slice(face * 9, face * 9 + 9)).size === 1);

const stripGrip = (algorithm: string) => algorithm.replace(/^\{L,U\} /, "");
/** S và S' là sledge và sledge ngược. */
const expand = (algorithm: string) => algorithm.replace(/S'/g, "L R' L' R").replace(/\bS\b/g, "R' L R L'");

const AUF = ["", "U", "U'"];
const lt1 = stripGrip(FTO_L3T_CASES.find(row => row.id === "LT-1")!.algorithm);

/**
 * Mỗi chặng chỉ làm phần việc của mình: PF ghép xong thì còn case TL-1 ("S"), TL giải xong
 * triples thì còn hai tâm lệch của case LT-1. TCP và LT giải trọn khối.
 */
const rest = (group: string) => (group === "PF" ? ["S", lt1] : group === "TL" ? [lt1] : []);

describe("kiểm định hình case FTO bằng mô hình khối", () => {
  it("công thức (bỏ lần cầm {L,U} ở đầu) làm xong chặng của nó trên khối vẽ trong hình", () => {
    const cases = [
      ...FTO_L3T_CASES.map(row => ({ ...row, key: `l3t ${row.id}` })),
      ...FTO_2_LOOK_L3T_CASES.map(row => ({ ...row, key: `l3t2 ${row.id}` })),
    ];
    expect(cases.length).toBe(61);
    const wrong = cases.filter(row => {
      const steps = [stripGrip(row.algorithm), ...rest(row.group.startsWith("PF") ? "PF" : row.group)];
      // Giữa hai chặng được xoay U (AUF) để đưa case kế tiếp về đúng hướng.
      const states = steps.reduce(
        (current, step) => current.flatMap(state => AUF.map(auf => apply(auf ? apply(state, auf) : state, expand(step)))),
        [row.caseState!],
      );
      return !states.some(state => AUF.some(auf => solved(auf ? apply(state, auf) : state)));
    });
    expect(wrong.map(row => row.key)).toEqual([]);
  });
});
