// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { puzzles } from "cubing/puzzles";
import { ExperimentalSVGAnimator } from "cubing/twisty";
import { describe, expect, it } from "vitest";
import { PYRAMINX_CATALOG } from "../client/src/features/pyraminx/lib/pyraminxData";
import { invertPyraminxAlgorithm } from "../client/src/features/pyraminx/lib/pyraminxAlg";
import { SQ1_CATALOG } from "../client/src/features/squareOne/lib/squareOneCatalog";
import { invertSquareOneAlgorithm } from "../client/src/features/squareOne/lib/squareOneAlg";

/** Hình pyraminx và Square-1 vẽ sẵn phải tô giống hệt bộ vẽ 2D của cubing.js. */
const read = (lane: string, id: string) =>
  readFileSync(join(process.cwd(), "client/public/diagrams", lane, `${encodeURIComponent(id)}.svg`), "utf8");

/** jsdom đổi "#26f" trong mẫu thành "rgb(...)": đưa hai bên về cùng một dạng. */
function colour(value: string | null) {
  const probe = document.createElement("div");
  probe.style.color = value ?? "";
  return probe.style.color;
}

async function wrongCases(name: "pyraminx" | "square1", lane: string, rows: { id: string; scramble: string }[]) {
  const kpuzzle = await puzzles[name]!.kpuzzle();
  const animator = new ExperimentalSVGAnimator(kpuzzle, await puzzles[name]!.svg!());
  const stickers = [...animator.wrapperElement.querySelectorAll("[id*='-l']")].filter(element =>
    /-l\d+-o\d+$/.test(element.id) && !element.closest("defs"),
  );
  return rows.filter(row => {
    animator.draw(kpuzzle.defaultPattern().applyAlg(row.scramble));
    const reference = stickers.map(element => animator.gradients[element.id]!.children[0]!.getAttribute("stop-color"));
    const drawn = [...read(lane, row.id).matchAll(/<(?:use|polygon|path|rect)\b[^>]*?\sfill="([^"]+)"/g)]
      .map(match => match[1]!)
      .slice(1); // hình đầu là nền giấy
    return drawn.map(colour).join() !== reference.map(colour).join();
  }).map(row => row.id);
}

describe("hình pyraminx và Square-1 khớp bộ vẽ của cubing.js", () => {
  it("pyraminx", async () => {
    const rows = PYRAMINX_CATALOG.map(row => ({ id: row.id, scramble: invertPyraminxAlgorithm(row.algorithm) }));
    expect(await wrongCases("pyraminx", "pyraminx", rows)).toEqual([]);
  });

  it("square-1", { timeout: 60_000 }, async () => {
    const rows = SQ1_CATALOG.map(row => ({ id: row.id, scramble: invertSquareOneAlgorithm(row.algorithm) }));
    expect(await wrongCases("square1", "squareOne", rows)).toEqual([]);
  });
});
