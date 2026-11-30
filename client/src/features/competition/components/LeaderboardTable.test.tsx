// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { screen, within } from "@testing-library/dom";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { LeaderboardTable, type LeaderboardPlayer } from "./LeaderboardTable";

const player = (rank: number, extra: Partial<LeaderboardPlayer> = {}): LeaderboardPlayer => ({
  accountId: rank,
  displayName: `Người chơi ${rank}`,
  avatarUrl: null,
  points: 100 - rank * 5,
  wins: 10 - rank,
  rooms: 12 - rank,
  rank,
  ...extra,
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("LeaderboardTable", () => {
  it("liệt kê từng người một dòng, link tới lịch sử và đánh dấu dòng của bạn", () => {
    localStorage.setItem("cfop-language", "vi");
    render(
      <LanguageProvider>
        <LeaderboardTable players={[player(1), player(2), player(5, { displayName: "Minh Tuấn" })]} myAccountId={5} />
      </LanguageProvider>
    );
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(within(rows[0]!).getByRole("link")).toHaveAttribute("href", "/competition/player/1");
    expect(within(rows[0]!).getByText("95 điểm")).toBeInTheDocument();
    expect(within(rows[2]!).getByText("(bạn)")).toBeInTheDocument();
    expect(within(rows[0]!).queryByText("(bạn)")).not.toBeInTheDocument();
  });
});
