import { describe, expect, it } from "vitest";
import { isProfileCompetitionsView, PROFILE_COMPETITIONS_HREF } from "./profileViews";

describe("profile competition view intent", () => {
  it("recognizes the explicit view and legacy hash but ignores unrelated parameters", () => {
    expect(PROFILE_COMPETITIONS_HREF).toBe("/profile?view=competitions");
    expect(isProfileCompetitionsView("?view=competitions")).toBe(true);
    expect(isProfileCompetitionsView("", "#wca-competitions")).toBe(true);
    expect(isProfileCompetitionsView("?view=unknown", "#profile")).toBe(false);
    expect(isProfileCompetitionsView("")).toBe(false);
  });
  it("does not steal account reset, WCA return or password action routes", () => {
    for (const query of ["?reset=opaque", "?wca=linked", "?action=password"]) {
      expect(isProfileCompetitionsView(query, "#wca-competitions")).toBe(false);
      expect(isProfileCompetitionsView(query + "&view=competitions")).toBe(false);
    }
  });
});
