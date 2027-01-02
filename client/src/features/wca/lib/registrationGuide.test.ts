import { describe, expect, it } from "vitest";
import { registrationUrl, transferNote } from "./registrationGuide";

describe("registrationUrl", () => {
  it("opens the competition's own registration page on WCA", () => {
    expect(registrationUrl({ id: "HanoiOpen2027", externalRegistrationPage: null })).toBe("https://www.worldcubeassociation.org/competitions/HanoiOpen2027/register");
  });

  it("prefers the organiser's own page", () => {
    expect(registrationUrl({ id: "X2027", externalRegistrationPage: "https://cubing.example/signup" })).toBe("https://cubing.example/signup");
  });
});

describe("transferNote", () => {
  it("joins every part with the date written day first", () => {
    expect(transferNote({ name: " Jane Test ", email: "jane@example.com", birthDate: "2001-06-22", wcaId: "2025test12", events: ["3×3", "OH"] })).toBe(
      "Jane Test jane@example.com 22/06/2001 2025TEST12 3x3 OH"
    );
  });

  it("leaves out what was not typed", () => {
    expect(transferNote({ name: "Jane", email: "", birthDate: "", wcaId: "", events: [] })).toBe("Jane");
  });
});
