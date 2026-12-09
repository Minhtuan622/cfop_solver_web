import { buildShareUrl, parseShareParams, type ShareKind } from "@/features/puzzle-solver/lib/shareLink";
import { isTimerEventId } from "@/lib/timerEvents";
import { buildTimerPath, parseTimerLink } from "@/lib/timerLink";

/** Which solver a WCA event opens. Events with no solver (FTO) are absent. */
const SOLVER_KIND: Record<string, ShareKind> = {
  "333": "cfop",
  "333oh": "cfop",
  "333bf": "bld",
  "333mbf": "bld",
  "333fm": "fm",
  "222": "222",
  "444": "444red",
  "444bf": "444bld",
  "555": "555red",
  "555bf": "555bld",
  "666": "666red",
  "777": "777red",
  pyram: "pyram",
  skewb: "skewb",
  minx: "minx",
  clock: "clock",
  sq1: "sq1",
};

/** Link that loads the scramble in the timer, or null when the timer would refuse it. */
export function timerLinkFor(eventId: string, scramble: string): string | null {
  if (!isTimerEventId(eventId)) return null;
  const path = buildTimerPath(eventId, scramble);
  return parseTimerLink(path.slice(path.indexOf("?"))) ? path : null;
}

/** Link that opens the solver with the scramble filled in, or null when no solver takes this event or scramble. */
export function solverLinkFor(eventId: string, scramble: string): string | null {
  const kind = SOLVER_KIND[eventId];
  if (!kind) return null;
  try {
    const url = buildShareUrl("", { kind, scramble });
    return parseShareParams(url.slice(url.indexOf("?"))) ? url : null;
  } catch {
    return null;
  }
}
