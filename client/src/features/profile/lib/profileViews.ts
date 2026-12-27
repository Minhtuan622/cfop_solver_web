/** A view intent, not a layout change or a WCA account mutation. */
export const PROFILE_COMPETITIONS_HREF = "/profile?view=competitions";
export const PROFILE_WCA_COMPETITIONS_ID = "wca-competitions";

export function isProfileCompetitionsView(search: string, hash = "") {
  const params = new URLSearchParams(search);
  // Password reset, OAuth returns and account actions keep their existing route handling.
  if (params.has("reset") || params.has("wca") || params.has("action")) return false;
  return params.get("view") === "competitions" || hash === `#${PROFILE_WCA_COMPETITIONS_ID}`;
}
