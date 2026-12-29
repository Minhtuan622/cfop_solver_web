import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CompStandings } from "./CompStandings";

afterEach(cleanup);

it("mỗi lượt có số thứ tự, kể cả DNF, DNS và lượt còn trống", () => {
  localStorage.setItem("cfop-language", "vi");
  render(
    <LanguageProvider>
      <CompStandings
        event={{ eventId: "333", format: "ao5" }}
        people={[{ id: 1, name: "An", attempts: [{ ms: 12_340, penalty: "none" }, { ms: 12_340, penalty: "+2" }, { ms: 0, penalty: "DNF" }, { ms: 0, penalty: "DNS" }, null] }]}
      />
    </LanguageProvider>
  );
  const cells = screen.getByRole("listitem").querySelectorAll("[data-standing-attempt]");
  expect(Array.from(cells, cell => cell.textContent)).toEqual(["1Lượt 1:12.34", "2Lượt 2:14.34+", "3Lượt 3:DNF", "4Lượt 4:DNS", "5Lượt 5:–"]);
  localStorage.clear();
});
