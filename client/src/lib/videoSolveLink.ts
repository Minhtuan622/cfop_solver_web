import { isPracticeSessionId, practiceSessionIds } from "@shared/personalBests";
import { isSolvedAnyOrientation, parseFastMoves, stateFromScramble } from "./fastCube";
import { readStoredSolveHistory, type SolveHistoryEntry } from "./solveHistory";
import { DEFAULT_SESSION_ID, readStoredSessions, type SolveSession } from "./solveSessions";

const PREFIX = "#solve=";
const MAX_ID_LENGTH = 128;
const FACE_TURN = /^[URFDLB](?:2|')?$/;
const LEGACY_PRACTICE_TAG = /^(?:F2L-\d{2}(?:-(?:FL|BR|BL))?|OLL-\d{2}|PLL-(?:Aa|Ab|[EFHYTVZ]|Ga|Gb|Gc|Gd|Ja|Jb|Na|Nb|Ra|Rb|Ua|Ub)|COLL-(?:AS|Sune|Pi|[LUTH])-\d+|OLLCP-\d{2}-\d+|ZBLL[A-Z]+-\d+|1LLL-\d{2}-\d+)$/i;

/** Only an existing successful, regular 3×3 solve with an independently stored face-turn scramble. */
export function canPreviewVideoSolve(entry: SolveHistoryEntry, sessions: readonly SolveSession[]): boolean {
  if (entry.deletedAt !== undefined || !["manual", "bluetooth", "smartcube"].includes(entry.source ?? "") || (entry.eventId !== undefined && entry.eventId !== "333") || entry.fmc || entry.multiBlind
    || entry.inputKind !== "scramble" || entry.penalty !== "none" || !Number.isFinite(entry.elapsedMs) || entry.elapsedMs <= 0
    || !entry.id || entry.id.length > MAX_ID_LENGTH || isPracticeSessionId(entry.sessionId, practiceSessionIds(sessions))) return false;
  if (entry.sessionId && entry.sessionId !== DEFAULT_SESSION_ID && !sessions.some(session => session.id === entry.sessionId && session.kind === "normal" && session.eventId === "333")) return false;
  if ((!entry.sessionId || entry.sessionId === DEFAULT_SESSION_ID) && entry.tags.some(tag => LEGACY_PRACTICE_TAG.test(tag))) return false;
  try {
    const moves = parseFastMoves(entry.input);
    return moves.length > 0 && moves.every(move => FACE_TURN.test(move)) && !isSolvedAnyOrientation(stateFromScramble(entry.input));
  } catch {
    return false;
  }
}

/** Keep the local solve ID in a fragment, never a server-facing query parameter. */
export function videoSolvePreviewHref(entry: SolveHistoryEntry, sessions: readonly SolveSession[]): string | null {
  if (!canPreviewVideoSolve(entry, sessions)) return null;
  try { return `/video${PREFIX}${encodeURIComponent(entry.id)}`; } catch { return null; }
}

export const isVideoSolvePreviewHash = (hash: string) => hash.startsWith(PREFIX);

export function videoSolveIdFromHash(hash: string): string | null {
  if (!isVideoSolvePreviewHash(hash) || hash.length > PREFIX.length + MAX_ID_LENGTH * 12) return null;
  try {
    const id = decodeURIComponent(hash.slice(PREFIX.length));
    return id && id.length <= MAX_ID_LENGTH ? id : null;
  } catch {
    return null;
  }
}

export function readVideoSolveTarget(id: string | null): SolveHistoryEntry | null {
  if (!id) return null;
  const matches = readStoredSolveHistory().filter(item => item.id === id);
  const entry = matches[0];
  return matches.length === 1 && entry && canPreviewVideoSolve(entry, readStoredSessions()) ? entry : null;
}

export function isSameVideoSolveTarget(before: SolveHistoryEntry, current: SolveHistoryEntry | null): boolean {
  return current !== null && current.id === before.id && current.createdAt === before.createdAt
    && current.input === before.input && current.elapsedMs === before.elapsedMs
    && current.source === before.source && current.eventId === before.eventId && current.sessionId === before.sessionId;
}

/** Input is a rotation sequence, not a face turn or a guessed cross colour. */
export function previewInspection(input: string): string | null {
  const normalized = input.trim().replace(/\s+/g, " ");
  return normalized.length <= 80 && /^(?:[xyz](?:2|')?(?: [xyz](?:2|')?)*)?$/.test(normalized) ? normalized : null;
}
