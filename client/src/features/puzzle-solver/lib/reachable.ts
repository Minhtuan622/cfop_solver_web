/**
 * Loại nhanh khối không xoay ra được (một góc bị vặn, hai mảnh bị đảo) trước khi tìm lời giải:
 * bộ tìm chỉ bỏ cuộc sau khi hết giờ. Bất biến (tổng hướng, chẵn lẻ hoán vị) được giữ lại khi
 * MỌI nước đi cơ bản đều giữ nó, nên không bao giờ loại nhầm khối thật.
 */
type Orbit = { pieces: readonly number[]; orientation: readonly number[] };
export type Transformation = Record<string, { permutation: readonly number[]; orientationDelta: readonly number[] }>;
type Definition = {
  orbits: readonly { orbitName: string; numPieces: number; numOrientations: number }[];
  moves: Record<string, Transformation>;
};

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

function parity(permutation: readonly number[]) {
  const seen = new Set<number>();
  let even = 0;
  for (let start = 0; start < permutation.length; start += 1) {
    let length = 0;
    for (let i = start; !seen.has(i); i = permutation[i]!) {
      seen.add(i);
      length += 1;
    }
    if (length) even ^= (length - 1) & 1;
  }
  return even;
}

export function isReachable(definition: Definition, pattern: Record<string, Orbit>): boolean {
  const moves = Object.values(definition.moves);
  const orientationGroups: string[][] = [];
  const parityGroups: string[][] = [];
  for (const { orbitName, numOrientations } of definition.orbits) {
    orientationGroups.push([orbitName]);
    parityGroups.push([orbitName]);
    const same = definition.orbits.filter(orbit => orbit.numOrientations === numOrientations).map(orbit => orbit.orbitName);
    if (same[0] === orbitName && same.length > 1) orientationGroups.push(same);
  }
  parityGroups.push(definition.orbits.map(orbit => orbit.orbitName));

  for (const group of orientationGroups) {
    const modulus = definition.orbits.find(orbit => orbit.orbitName === group[0])!.numOrientations;
    const total = (read: (name: string) => readonly number[]) => sum(group.map(name => sum(read(name)))) % modulus;
    if (moves.every(move => total(name => move[name]!.orientationDelta) === 0) && total(name => pattern[name]!.orientation) !== 0)
      return false;
  }
  for (const group of parityGroups) {
    const total = (read: (name: string) => readonly number[]) => sum(group.map(name => parity(read(name)))) % 2;
    if (moves.every(move => total(name => move[name]!.permutation) === 0) && total(name => pattern[name]!.pieces) !== 0)
      return false;
  }
  return true;
}
