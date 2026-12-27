import { heldMove } from "@/lib/scrambleOrientation";
import type { CrossColor, SolverResult } from "@/lib/solverRuntime";

export const PROFILE_FACES = ["R", "L", "U", "D", "F", "B"] as const;
export type MoveFamilyProfile = {
  faces: Record<typeof PROFILE_FACES[number], number>;
  wide: number;
  slice: number;
  /** 180° layer turns only: a subset of faces + wide + slice. */
  halfTurns: number;
  rotations: number;
};

/** Only explicit individual tokens; no guessing from invalid or macro notation. */
export function moveFamilyProfile(moves: readonly string[]): MoveFamilyProfile | null {
  const profile: MoveFamilyProfile = { faces: { R: 0, L: 0, U: 0, D: 0, F: 0, B: 0 }, wide: 0, slice: 0, halfTurns: 0, rotations: 0 };
  for (const raw of moves) {
    const move = raw.replace(/[’′]/g, "'").replace(/2'$/, "2").replace(/^([URFDLB])w/, (_, face: string) => face.toLowerCase());
    if (!/^[URFDLBurfdlbMESxyz](?:2|')?$/.test(move)) return null;
    const base = move[0]!;
    if (/^[xyz]$/.test(base)) { profile.rotations++; continue; }
    if (/^[urfdlb]$/.test(base)) profile.wide++;
    else if (/^[MES]$/.test(base)) profile.slice++;
    else profile.faces[base as typeof PROFILE_FACES[number]]++;
    if (move.endsWith("2")) profile.halfTurns++;
  }
  return profile;
}

/** The candidate's studio-frame trace must be expressed in the Follow hold. */
export function heldMoveFamilyProfile(result: Pick<SolverResult, "trace">, crossColor: CrossColor): MoveFamilyProfile | null {
  const moves = result.trace.map(step => step.move);
  if (!moveFamilyProfile(moves)) return null;
  return moveFamilyProfile(moves.map(move => heldMove(move, crossColor)));
}
