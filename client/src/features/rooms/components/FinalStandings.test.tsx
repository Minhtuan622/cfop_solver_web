// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { FinalStandings } from "./FinalStandings";

afterEach(cleanup);

describe("FinalStandings", () => {
  it("xếp đúng thứ tự máy chủ trả về kèm điểm", () => {
    render(
      <LanguageProvider>
        <FinalStandings title="CLB" eventId="333" accountId={2} standings={[
          { accountId: 1, displayName: "Nam", lastResult: null, score: 12_500 },
          { accountId: 2, displayName: "Bảo", lastResult: null, score: null },
        ]} />
      </LanguageProvider>
    );
    const rows = screen.getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Nam00:12.50");
    expect(rows[1]).toHaveTextContent("Bảo(bạn)DNF");
  });
});
