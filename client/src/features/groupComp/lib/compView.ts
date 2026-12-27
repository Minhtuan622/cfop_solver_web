import { attemptCount, compSummary, type CompAttempts, type CompEvent } from "@shared/groupComp";
export function compViewHref(groupId: number, compId: number, event: CompEvent | undefined, readOnly: boolean) {
  const params = new URLSearchParams();
  if (readOnly) params.set("view", "results");
  if (event) params.set("event", event.eventId);
  const query = params.toString();
  return `/community/g/${groupId}/comps/${compId}${query ? `?${query}` : ""}`;
}
export function compViewSelection(events: readonly CompEvent[], search: string) {
  const params = new URLSearchParams(search);
  return { event: events.find(item => item.eventId === params.get("event")) ?? events[0], readOnly: params.get("view") === "results" };
}
export function compEventProgress(event: CompEvent, people: readonly { attempts: CompAttempts }[]) {
  return { entered: people.reduce((sum, person) => sum + compSummary(event.format, person.attempts).entered, 0), total: people.length * attemptCount(event.format) };
}
