import { describe, expect, it } from "vitest";
import { SQ1_CATALOG, type SquareOneCatalogCase } from "@/features/squareOne/lib/squareOneCatalog";

/**
 * Mô hình Square-1 để kiểm công thức: hai tầng, mỗi tầng 12 ô 30° (góc chiếm 2 ô, cạnh 1 ô).
 * Ô và chiều xoay theo cubing.js: (x,y) đẩy tầng trên x ô, tầng dưới y ô; "/" đổi ô 6–11 với 12–17.
 * Trạng thái của case = làm ngược công thức từ khối giải; mọi lát cắt phải không đi ngang một góc.
 */
type State = number[];
type Move = "/" | [number, number];
const SOLVED: State = Array.from({ length: 24 }, (_, i) => i);
const MATE = new Map<number, number>();
for (const first of [0, 3, 6, 9, 13, 16, 19, 22]) {
  MATE.set(first, first + 1);
  MATE.set(first + 1, first);
}

const turn = (state: State, x: number, y: number) => {
  const out = state.slice();
  for (let i = 0; i < 12; i += 1) {
    out[(((i + x) % 12) + 12) % 12] = state[i]!;
    out[12 + ((((i + y) % 12) + 12) % 12)] = state[12 + i]!;
  }
  return out;
};
const canSlash = (state: State) =>
  [[5, 6], [11, 0], [17, 18], [23, 12]].every(([a, b]) => MATE.get(state[a!]!) !== state[b!]);
const slash = (state: State) => {
  const out = state.slice();
  for (let i = 0; i < 6; i += 1) {
    out[6 + i] = state[12 + i]!;
    out[12 + i] = state[6 + i]!;
  }
  return out;
};

const parse = (algorithm: string): Move[] =>
  algorithm.match(/\/|\(\s*-?\d+\s*,\s*-?\d+\s*\)/g)!.map(token =>
    token === "/" ? "/" : (token.slice(1, -1).split(",").map(Number) as [number, number]),
  );

const SHIFTS = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6];
function caseStateOf(algorithm: string): State | null {
  const moves = parse(algorithm);
  for (const a of SHIFTS)
    for (const b of SHIFTS) {
      let state = turn(SOLVED, a, b);
      let legal = true;
      for (let i = moves.length - 1; i >= 0 && legal; i -= 1) {
        const move = moves[i]!;
        if (move !== "/") state = turn(state, -move[0], -move[1]);
        else if (canSlash(state)) state = slash(state);
        else legal = false;
      }
      if (legal) return state;
    }
  return null;
}

type Piece = { corner: boolean; id: number };
function layerOf(state: State, base: number): Piece[] {
  const cells = state.slice(base, base + 12);
  let start = 0;
  while (MATE.get(cells[start]!) === cells[(start + 11) % 12]) start += 1;
  const pieces: Piece[] = [];
  for (let i = 0; i < 12; ) {
    const id = cells[(start + i) % 12]!;
    const corner = MATE.has(id);
    pieces.push({ corner, id });
    i += corner ? 2 : 1;
  }
  return pieces;
}
const rotations = <T,>(list: T[]) => list.map((_, i) => [...list.slice(i), ...list.slice(0, i)]);
const canon = (text: string) => rotations([...text]).map(chars => chars.join("")).sort()[0]!;
const shapeOf = (state: State, base: number) =>
  canon(layerOf(state, base).map(piece => (piece.corner ? "C" : "E")).join(""));

const CUBE = canon("CECECECE");
/** Hình của fist và paw khi đi thành cặp. */
const CHIRAL: Record<string, string> = {
  "Left Fist": "CCEECECE", "Right Fist": "CCECECEE", "Left Pawn": "CCCECEEE", "Right Pawn": "CCCEEECE",
};
/** Nguồn công thức đọc tên fist ở tầng dưới theo chiều nhìn từ trên khi tầng trên không phải fist/paw. */
const MIRRORED: Record<string, string> = {
  "Left Fist": CHIRAL["Right Fist"]!, "Right Fist": CHIRAL["Left Fist"]!,
};

const cases = SQ1_CATALOG.map(item => ({ ...item, state: caseStateOf(item.algorithm) }));
const of = (family: SquareOneCatalogCase["family"]) => cases.filter(item => item.family === family);
const layerNames = (name: string) => name.replace(/\s*\((Odd|Even)\)/, "").split(/ \/ | & /);

describe("kiểm định công thức Square-1", () => {
  it("mọi công thức làm được trên khối thật (lát cắt không đi ngang góc)", () => {
    expect(cases.filter(item => !item.state).map(item => item.id)).toEqual([]);
  });

  it("số lát cắt khớp tên nhóm ở CS, CSP và OBL", () => {
    const wrong = cases
      .filter(item => ["cs", "csp", "obl"].includes(item.family))
      .filter(item => parse(item.algorithm).filter(move => move === "/").length !== Number.parseInt(item.group, 10))
      .map(item => item.id);
    expect(wrong).toEqual([]);
  });

  it("CS: mỗi case ra đúng hai hình ghi trong tên, 169 case không trùng nhau", () => {
    const known = new Map<string, string>();
    const wrong: string[] = [];
    const states = new Set<string>();
    for (const item of of("cs")) {
      const names = layerNames(item.name);
      const shapes = [shapeOf(item.state!, 0), shapeOf(item.state!, 12)];
      states.add(shapes.join("|"));
      names.forEach((name, layer) => {
        let expected = CHIRAL[name];
        if (MIRRORED[name] && layer === 1 && !CHIRAL[names[0]!]) expected = MIRRORED[name];
        expected ??= known.get(name) ?? shapes[layer]!;
        if (!CHIRAL[name]) known.set(name, expected);
        if (shapes[layer] !== expected) wrong.push(item.id);
      });
    }
    expect(wrong).toEqual([]);
    expect(states.size).toBe(169);
  });

  it("CSP: hình khớp tên, bản Odd và Even khác parity", () => {
    const known = new Map<string, string>();
    const wrong: string[] = [];
    const sign = (ids: number[]) =>
      ids.reduce((sum, id, i) => sum + ids.slice(i + 1).filter(other => other < id).length, 0) % 2;
    const parities = (state: State) => {
      const read = (base: number) => {
        const layer = layerOf(state, base);
        const shape = shapeOf(state, base);
        return rotations(layer).filter(list => list.map(p => (p.corner ? "C" : "E")).join("") === shape);
      };
      const found = new Set<number>();
      for (const top of read(0))
        for (const bottom of read(12)) {
          const all = [...top, ...bottom];
          found.add((sign(all.filter(p => p.corner).map(p => p.id)) + sign(all.filter(p => !p.corner).map(p => p.id))) % 2);
        }
      return [...found].sort().join("");
    };
    const byShape = new Map<string, string[]>();
    for (const item of of("csp")) {
      layerNames(item.name).forEach((name, layer) => {
        const shape = shapeOf(item.state!, layer * 12);
        if (!known.has(name)) known.set(name, shape);
        if (known.get(name) !== shape) wrong.push(item.id);
      });
      const base = item.name.replace(/\s*\((Odd|Even)\)/, "");
      byShape.set(base, [...(byShape.get(base) ?? []), parities(item.state!)]);
    }
    expect(wrong).toEqual([]);
    // Hình đối xứng cho cả hai parity ("01") nên không phân biệt được bằng mô hình.
    const same = [...byShape].filter(([, list]) => list.length === 2 && list[0] === list[1] && list[0] !== "01");
    expect(same.map(([name]) => name)).toEqual([]);
  });

  const home = [layerOf(SOLVED, 0), layerOf(SOLVED, 12)];
  const isHome = (id: number, layer: number) => (layer ? id >= 12 : id < 12);

  it("CP, EO, EP giữ khối vuông", () => {
    const wrong = [...of("cp"), ...of("eo"), ...of("ep")]
      .filter(item => shapeOf(item.state!, 0) !== CUBE || shapeOf(item.state!, 12) !== CUBE)
      .map(item => item.id);
    expect(wrong).toEqual([]);
  });

  it("CP: góc đổi chỗ kề hay chéo đúng như tên", () => {
    const kind = (state: State, layer: number) => {
      const solved = home[layer]!.filter(p => p.corner).map(p => p.id);
      const order = layerOf(state, layer * 12).filter(p => p.corner).map(p => solved.indexOf(p.id));
      const start = order.indexOf(0);
      const text = [...order.slice(start), ...order.slice(0, start)].join("");
      return text === "0123" ? "Solved" : text === "0321" ? "Opp" : "Adj";
    };
    const wrong = of("cp").filter(item =>
      layerNames(item.name).some((name, layer) => kind(item.state!, layer) !== name),
    );
    expect(wrong.map(item => item.id)).toEqual([]);
  });

  it("EO: số cạnh lật (và kề hay đối) đúng như tên", () => {
    const kind = (state: State, layer: number) => {
      const wrong = layerOf(state, layer * 12)
        .filter(p => !p.corner)
        .flatMap((p, i) => (isHome(p.id, layer) ? [] : [i]));
      if (wrong.length !== 2) return String(wrong.length);
      return wrong[1]! - wrong[0]! === 2 ? "Opp" : "Adj";
    };
    const wrong = of("eo").filter(item =>
      layerNames(item.name).some((name, layer) => kind(item.state!, layer) !== name),
    );
    expect(wrong.map(item => item.id)).toEqual([]);
  });

  it("EP: hoán vị cạnh đúng như tên", () => {
    // Đọc cạnh theo thứ tự bắt đầu từ cùng một góc đã giải; `x[i]` là cạnh đang nằm ở vị trí i.
    const kind = (state: State, layer: number) => {
      const solved = home[layer]!;
      const corners = solved.filter(p => p.corner).map(p => p.id);
      const first = solved.findIndex(p => p.id === corners[0]);
      const edges = [...solved.slice(first), ...solved.slice(0, first)].filter(p => !p.corner).map(p => p.id);
      const aligned = rotations(layerOf(state, layer * 12)).find(
        list => list[0]!.id === corners[0] && list.filter(p => p.corner).map(p => p.id).join() === corners.join(),
      )!;
      const x = aligned.filter(p => !p.corner).map(p => edges.indexOf(p.id));
      const moved = x.flatMap((value, i) => (value === i ? [] : [i]));
      if (moved.length === 0) return "Solved";
      if (moved.length === 2) return moved[1]! - moved[0]! === 2 ? "Opp" : "Adj";
      // Hai chiều của vòng 3 cạnh; tầng dưới đọc tên theo chiều nhìn từ trên nên ngược với tầng trên.
      if (moved.length === 3) return (x[moved[0]!] === moved[1]) === (layer === 0) ? "Ub" : "Ua";
      if (x.every((value, i) => x[value] === i)) return x[0] === 2 ? "H" : "Z";
      return `vòng 4 ${x.join("")}`;
    };
    const four = ["W", "O+", "O-"];
    const wrong = of("ep").filter(item =>
      layerNames(item.name).some((name, layer) => {
        const got = kind(item.state!, layer);
        return four.includes(name) ? !got.startsWith("vòng 4") : got !== name;
      }),
    );
    expect(wrong.map(item => item.id)).toEqual([]);
  });
});
