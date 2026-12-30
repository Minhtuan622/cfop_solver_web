import { ACCOUNT_OWNER_KEY } from "./accountData";
import { readStoredValue } from "./browserStorage";

export const COACH_TIMER_SETUPS = ["f2l", "oll", "pll", "remeasure", "baseline"] as const;
export type CoachTimerSetup = (typeof COACH_TIMER_SETUPS)[number];
const KEY = "cfop-coach-timer-request-v1";

export function coachTimerOwner() {
  const owner = Number(readStoredValue(ACCOUNT_OWNER_KEY) ?? 0);
  return Number.isSafeInteger(owner) && owner > 0 ? String(owner) : "guest";
}

/** Do not override an existing scramble link or accept arbitrary setup values. */
export function parseCoachTimerSetup(search: string): CoachTimerSetup | null {
  const params = new URLSearchParams(search);
  const values = params.getAll("coach");
  if (values.length !== 1 || params.has("event") || params.has("scramble")) return null;
  return COACH_TIMER_SETUPS.find(setup => setup === values[0]) ?? null;
}

const CASE_IDS = {
  f2l: /^F2L-(?:0[1-9]|[1-3]\d|4[01])(?:-(?:FL|BR|BL))?$/,
  oll: /^OLL-(?:0[1-9]|[1-4]\d|5[0-7])$/,
  pll: /^PLL-(?:Aa|Ab|[EFHYTVZ]|Ga|Gb|Gc|Gd|Ja|Jb|Na|Nb|Ra|Rb|Ua|Ub)$/,
};
export function isCoachTargetCase(setup: CoachTimerSetup, id: unknown): id is string {
  return setup !== "remeasure" && setup !== "baseline" && typeof id === "string" && CASE_IDS[setup].test(id);
}
type PendingSetup = { token: string; setup: CoachTimerSetup; owner: string; caseId?: string };
function readPending(): PendingSetup | null {
  try {
    const raw = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as Partial<PendingSetup> | null;
    return raw && typeof raw.token === "string" && typeof raw.owner === "string" &&
      (COACH_TIMER_SETUPS as readonly unknown[]).includes(raw.setup) && (raw.caseId === undefined || isCoachTargetCase(raw.setup!, raw.caseId)) ? raw as PendingSetup : null;
  } catch { return null; }
}

/**
 * A one-use, tab-local setup request from the Coach button. A pasted/stale
 * URL or a request belonging to another local history owner does nothing.
 */
export function createCoachTimerPath(setup: CoachTimerSetup, caseId?: string): string | null {
  if (caseId !== undefined && !isCoachTargetCase(setup, caseId)) return null;
  try {
    const token = crypto.randomUUID();
    window.sessionStorage.setItem(KEY, JSON.stringify({ token, setup, owner: coachTimerOwner(), ...(caseId ? { caseId } : {}) }));
    return `/timer?${new URLSearchParams({ coach: setup, request: token })}`;
  } catch { return null; }
}

export function readCoachTimerRequest(search: string): CoachTimerSetup | null {
  const setup = parseCoachTimerSetup(search);
  const tokens = new URLSearchParams(search).getAll("request");
  const pending = readPending();
  return setup && tokens.length === 1 && pending?.token === tokens[0] &&
    pending.setup === setup && pending.owner === coachTimerOwner() ? setup : null;
}

/** Exact case is tab-local, never accepted from the URL alone. */
export function readCoachTimerCase(search: string): string | null {
  return readCoachTimerRequest(search) ? readPending()?.caseId ?? null : null;
}
export function clearCoachTimerRequest(search?: string) {
  const pending = readPending();
  if (!pending) return;
  const same = search === undefined
    ? pending.owner === coachTimerOwner()
    : new URLSearchParams(search).get("request") === pending.token;
  if (same) try { window.sessionStorage.removeItem(KEY); } catch { /* request remains inert if it belongs to another owner */ }
}
