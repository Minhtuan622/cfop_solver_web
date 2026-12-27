import { expect, it } from "vitest";
import type { CompEvent } from "@shared/groupComp";
import { compViewHref, compViewSelection, compEventProgress } from "./compView";
const events: CompEvent[] = [{ eventId: "333", format: "ao5" }, { eventId: "222", format: "mo3" }];
it("copies only canonical event identities, falls back for unknown events", () => {
  const selection = compViewSelection(events, "view=results&event=222&token=private");
  expect(selection).toEqual({ event: events[1], readOnly: true });
  expect(compViewHref(5, 7, selection.event, true)).toBe("/community/g/5/comps/7?view=results&event=222");
  expect(compViewSelection(events, "event=unknown").event).toEqual(events[0]);
});
it("counts entered slots, including DNS/DNF but not hidden slots", () => {
  expect(compEventProgress(events[1]!, [{ attempts: [{ ms: 0, penalty: "DNS" }, null, { ms: 0, penalty: "DNF" }, { ms: 1000, penalty: "none" }] }])).toEqual({ entered: 2, total: 3 });
});
