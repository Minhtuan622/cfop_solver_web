// @vitest-environment node
import { describe, expect, it } from "vitest";
import { NAV_KEYS, gridPosition, navSticker, nextSticker, visibleStickers, type NavKey, type NavSticker } from "./stickerNav";
import { loadStateModel } from "./stateSolve";
import type { KPuzzleId } from "./puzzleState";

async function netOf(id: KPuzzleId) {
  const model = await loadStateModel(id);
  return visibleStickers(model.stickers).map(sticker => navSticker(sticker.id, sticker.face, sticker.points));
}

function reachable(stickers: readonly NavSticker[]) {
  const seen = new Set([stickers[0]!.id]);
  const queue = [stickers[0]!.id];
  while (queue.length) {
    const id = queue.shift()!;
    for (const key of NAV_KEYS) {
      const next = nextSticker(stickers, id, key as NavKey);
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen;
}

describe("đi lại trên lưới sticker bằng phím", () => {
  it.each(["2x2x2", "3x3x3", "pyraminx", "skewb", "megaminx"] as const)("tới được mọi ô của %s", async id => {
    const stickers = await netOf(id);
    expect(reachable(stickers).size).toBe(stickers.length);
  });

  it("mỗi mặt 3×3 còn đúng 9 ô, tâm chỉ tính một lần", async () => {
    const stickers = await netOf("3x3x3");
    expect(stickers).toHaveLength(54);
  });

  it("mũi tên đi đúng ô bên cạnh trong một mặt 3×3", async () => {
    const stickers = await netOf("3x3x3");
    const face = stickers.filter(item => item.face === "F");
    const at = (row: number, column: number) =>
      face.find(item => {
        const position = gridPosition(face, item.id)!;
        return position.row === row && position.column === column;
      })!.id;
    expect(nextSticker(stickers, at(2, 2), "ArrowRight")).toBe(at(2, 3));
    expect(nextSticker(stickers, at(2, 2), "ArrowLeft")).toBe(at(2, 1));
    expect(nextSticker(stickers, at(2, 2), "ArrowUp")).toBe(at(1, 2));
    expect(nextSticker(stickers, at(2, 2), "ArrowDown")).toBe(at(3, 2));
    expect(nextSticker(stickers, at(2, 2), "Home")).toBe(at(1, 1));
    expect(nextSticker(stickers, at(2, 2), "End")).toBe(at(3, 3));
  });
});
