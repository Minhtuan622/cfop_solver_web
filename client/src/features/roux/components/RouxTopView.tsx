import { useEffect, useState } from "react";
import { CUBE_COLORS, CUBE_FALLBACK_COLOR } from "@/features/puzzle-3d/lib/cubeColors";
import { kpatternToFacelets } from "@/features/timer/lib/kpatternFacelets";
import { rouxFamilyOf, rouxSetup } from "../lib/rouxData";
import { bottomEdges, cmllTopViewCells, topViewCells } from "../lib/topView";

const cache = new Map<string, Promise<string>>();

function caseFacelets(setup: string) {
  let found = cache.get(setup);
  if (!found) {
    found = (async () => {
      const [{ puzzles }, { Alg }] = await Promise.all([
        import("cubing/puzzles"),
        import("cubing/alg"),
      ]);
      const kpuzzle = await puzzles["3x3x3"].kpuzzle();
      return kpatternToFacelets(
        kpuzzle.defaultPattern().applyAlg(new Alg(setup))
      );
    })();
    cache.set(setup, found);
  }
  return found;
}

const fillOf = (letter: string) => CUBE_COLORS[letter] ?? CUBE_FALLBACK_COLOR;

export function RouxTopView({
  caseId,
  algorithm,
  label,
  fallback,
}: {
  caseId: string;
  algorithm: string;
  label: string;
  fallback: React.ReactNode;
}) {
  const [facelets, setFacelets] = useState<string | null>(null);
  const setup = rouxSetup(caseId, algorithm);
  useEffect(() => {
    let cancelled = false;
    setFacelets(null);
    void caseFacelets(setup)
      .then(value => {
        if (!cancelled) setFacelets(value);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [setup]);

  if (!facelets) return <>{fallback}</>;
  const family = rouxFamilyOf(caseId);
  const cell = 20;
  const thin = 7;
  const offset = (index: number) => (index === 0 ? 0 : thin + (index - 1) * cell);
  const size = thin * 2 + cell * 3;
  const sticker = (key: string, x: number, y: number, width: number, height: number, letter: string) => (
    <rect key={key} x={x + 0.5} y={y + 0.5} width={width - 1} height={height - 1} rx={1.5} fill={fillOf(letter)} />
  );
  // LSE còn hai cạnh dưới đáy (DF, DB): vẽ thêm một cột bên phải, DB ngang hàng sau, DF ngang hàng trước.
  const bottom = family === "lse" ? bottomEdges(facelets) : null;
  const column = size + 5;
  const cells = family === "cmll" ? cmllTopViewCells(facelets) : topViewCells(facelets);
  return (
    <svg viewBox={`0 0 ${bottom ? column + cell : size} ${size}`} role="img" aria-label={label} className="w-full max-w-none">
      {cells.map(item => {
        const x = item.x === 4 ? thin + cell * 3 : offset(item.x);
        const y = item.y === 4 ? thin + cell * 3 : offset(item.y);
        const width = item.side && (item.x === 0 || item.x === 4) ? thin : cell;
        const height = item.side && (item.y === 0 || item.y === 4) ? thin : cell;
        return sticker(`${item.x}-${item.y}`, x, y, width, height, item.letter);
      })}
      {bottom ? (
        <>
          {sticker("db-side", column, 0, cell, thin, bottom.db.side)}
          {sticker("db", column, thin, cell, cell, bottom.db.bottom)}
          <text x={column + cell / 2} y={size / 2} textAnchor="middle" dominantBaseline="central" fontSize={9} className="fill-muted">
            D
          </text>
          {sticker("df", column, thin + cell * 2, cell, cell, bottom.df.bottom)}
          {sticker("df-side", column, thin + cell * 3, cell, thin, bottom.df.side)}
        </>
      ) : null}
    </svg>
  );
}
