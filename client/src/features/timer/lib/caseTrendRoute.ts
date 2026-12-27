export const CASE_TREND_HREF = "/timer?view=case-trend";

/** Only the dedicated view query. Do not intercept scramble, Coach or future Timer setup links. */
export function isCaseTrendView(search: string) {
  const params = new URLSearchParams(search);
  return params.size === 1 && params.get("view") === "case-trend";
}
