import { invertAlgorithm } from "@/lib/fastCube";

/** Trên 4×4, M là hai lát giữa (2L 2R'). "l r'" là xoay cả khối (Lw Rw') nên không dùng được. */
export function toCubingNotation(alg: string): string {
  return alg
    .split(/\s+/)
    .flatMap(token => {
      if (token === "M") return ["2L", "2R'"];
      if (token === "M'") return ["2L'", "2R"];
      if (token === "M2") return ["2L2", "2R2"];
      return [token];
    })
    .join(" ");
}

export function fourByFourParityScrambleOf(alg: string): string {
  return invertAlgorithm(toCubingNotation(alg));
}
