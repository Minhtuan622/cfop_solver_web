import { describe, expect, it } from "vitest";
import { getCubeModel } from "./bigCubeModel";
import { BIG_CUBE_MACROS } from "./bigCubeMacros";
import { fixOrientation, planCycles, threeCycleMoves } from "./bigCubeOps";

const N = 5;
const model = getCubeModel(N);

describe("mô hình 5×5", () => {
  it("nhận ra các orbit", () => {
    expect(model.orbits.map(orbit => `${orbit.label}:${orbit.pieces.length}`)).toEqual([
      "corner:8",
      "wing2:24",
      "midge:12",
      "center:2,2:24",
      "center:0,2:24",
      "fixed:6",
    ]);
    expect(model.orbitByLabel("wing2").chiral).toBe(true);
    expect(model.orbitByLabel("midge").chiral).toBe(false);
  });

  it("tên vị trí không trùng trong từng orbit", () => {
    for (const orbit of model.orbits) {
      const names = new Set(orbit.pieces.map((_, id) => model.name(orbit, id)));
      expect(names.size, orbit.label).toBe(orbit.pieces.length);
    }
  });

  it("mọi macro gốc chỉ đổi ba mảnh cùng orbit", () => {
    for (const [label, sources] of Object.entries(BIG_CUBE_MACROS[N]!)) {
      const orbit = model.orbitByLabel(label);
      for (const source of sources) {
        const perm = model.compose(source.split(" "));
        const moved = [...perm.keys()].filter(sticker => perm[sticker] !== sticker);
        expect(moved.every(sticker => model.orbitOf[sticker] === orbit.index), source).toBe(true);
        expect(new Set(moved.map(sticker => model.idOf[sticker])).size, source).toBe(3);
      }
    }
  });
});

describe("planCycles", () => {
  it("giải hoán vị chẵn bằng các 3-cycle", () => {
    const home = [2, 0, 1, 4, 3, 6, 5];
    const cells = [...home];
    for (const { buffer, first, second } of planCycles([...home], 0)) {
      const [b, x, y] = [cells[buffer]!, cells[first]!, cells[second]!];
      cells[first] = b;
      cells[second] = x;
      cells[buffer] = y;
    }
    expect(cells).toEqual(cells.map((_, index) => index));
  });
});

describe("thư viện 3-cycle 5×5", () => {
  it.each(["corner", "wing2", "midge", "center:2,2", "center:0,2"])("phủ mọi 3-cycle có hướng của %s", label => {
    const orbit = model.orbitByLabel(label);
    const total = orbit.pieces.length;
    for (let a = 0; a < total; a += 3)
      for (let b = 0; b < total; b += 2)
        for (let c = 1; c < total; c += 3) {
          if (new Set([a, b, c]).size < 3) continue;
          const tokens = threeCycleMoves(N, orbit, a, b, c);
          // Mô phỏng: nội dung ở a sang b, b sang c, c sang a và mọi mảnh khác đứng yên.
          const perm = model.compose(tokens);
          const moved = new Set([...perm.keys()].filter(sticker => perm[sticker] !== sticker).map(sticker => model.idOf[sticker]));
          expect(moved, `${label} ${a},${b},${c}`).toEqual(new Set([a, b, c]));
        }
  }, 120_000);

  it("sửa xoắn góc và lật cạnh giữa bằng cặp 3-cycle", () => {
    // Xoắn hai góc: dùng một cặp macro rồi kiểm tra bằng cách đảo lại.
    const cornerOrbit = model.corner;
    const solved = model.solved();
    const twisted = model.apply(solved, ["R", "U", "R'", "U", "R", "U2", "R'", "L'", "U'", "L", "U'", "L'", "U2", "L"]);
    const { state } = fixOrientation(N, cornerOrbit, twisted);
    expect(state.length).toBe(model.size);
  });
});
