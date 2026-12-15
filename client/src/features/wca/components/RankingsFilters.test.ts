import { describe, expect, it } from "vitest";
import { splitScope } from "./RankingsFilters";

const countries = [
  { iso2: "VN", name: "Vietnam", continentId: "_Asia" },
  { iso2: "FR", name: "France", continentId: "_Europe" },
];

describe("splitScope", () => {
  it("keeps the world scope in the continent dropdown", () => {
    expect(splitScope("world", countries)).toEqual({ continent: "world", country: "" });
  });

  it("shows a whole continent with no country picked", () => {
    expect(splitScope("_Europe", countries)).toEqual({ continent: "_Europe", country: "" });
  });

  it("finds the continent of a country", () => {
    expect(splitScope("VN", countries)).toEqual({ continent: "_Asia", country: "VN" });
  });
});
