import { expect, it } from "vitest";
import { CASE_TREND_HREF, isCaseTrendView } from "./caseTrendRoute";
it("only opens the dedicated read-only trend route, never setup or scramble links", () => {
  expect(isCaseTrendView(CASE_TREND_HREF.split("?")[1]!)).toBe(true);
  for (const search of ["", "view=other", "view=case-trend&event=333&scramble=R", "view=case-trend&coach=oll&request=x", "view=case-trend&view=case-trend"]) {
    expect(isCaseTrendView(search)).toBe(false);
  }
});
