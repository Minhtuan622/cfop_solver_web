import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { fireEvent, screen, within } from "@testing-library/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CompetitionLeaderboard from "./CompetitionLeaderboard";

const mocks = vi.hoisted(() => ({
  routeMatch: false,
  routeParams: undefined as { accountId: string } | undefined,
  leaderboard: { data: undefined as unknown, isLoading: false, isError: false },
  account: { data: null as unknown, isLoading: false },
  history: { data: undefined as unknown, isLoading: false, isError: false },
  playerHistory: { data: undefined as unknown, isLoading: false, isError: false },
}));

vi.mock("wouter", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode; [key: string]: unknown }) => <a href={href} {...props}>{children}</a>,
  useRoute: () => [mocks.routeMatch, mocks.routeParams],
}));

vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
    competition: {
      leaderboard: { useQuery: () => mocks.leaderboard },
      history: { useQuery: () => mocks.history },
      playerHistory: { useQuery: () => mocks.playerHistory },
    },
    cfopAccount: { me: { useQuery: () => mocks.account } },
  },));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));;

afterEach(() => cleanup());
beforeEach(() => {
  mocks.routeMatch = false;
  mocks.routeParams = undefined;
  mocks.leaderboard = { data: undefined, isLoading: false, isError: false };
  mocks.account = { data: null, isLoading: false };
  mocks.history = { data: undefined, isLoading: false, isError: false };
  mocks.playerHistory = { data: undefined, isLoading: false, isError: false };
});

describe("CompetitionLeaderboard", () => {
  it("hiển thị bảng xếp hạng và deep-link tới lịch sử người chơi", () => {
    mocks.leaderboard = { data: { startAt: new Date("2026-08-25T00:00:00Z"), endAt: new Date("2026-08-29T00:00:00Z"), players: [{ accountId: 42, displayName: "An", avatarUrl: null, points: 10, wins: 1, rooms: 1, rank: 1 }] }, isLoading: false, isError: false };
    render(<CompetitionLeaderboard />);

    expect(screen.getByRole("heading", { name: "Xếp hạng" })).toBeInTheDocument();
    const podium = screen.getByRole("list", { name: "Ba người dẫn đầu" });
    expect(within(podium).getByText("An")).toBeInTheDocument();
    expect(within(podium).getByText("An").closest("a")).toHaveAttribute("href", "/competition/player/42");
    expect(screen.getByLabelText("Nội dung thi đấu")).toHaveTextContent("Mọi nội dung thi đấu");
    fireEvent.click(screen.getByLabelText("Nội dung thi đấu"));
    fireEvent.click(screen.getByRole("option", { name: "3×3×3" }));
    expect(screen.getByLabelText("Nội dung thi đấu")).toHaveTextContent("3×3×3");
  });

  it("hiển thị skeleton khi đang tải bảng xếp hạng", () => {
    mocks.leaderboard = { data: undefined, isLoading: true, isError: false };
    render(<CompetitionLeaderboard />);
    expect(screen.getByRole("status", { name: "Đang tải bảng xếp hạng" })).toBeInTheDocument();
  });

  it.each([
    { eventId: "333", format: "ao5", score: null, label: "DNF", count: 5 },
    { eventId: "333", format: "ao5", score: undefined, label: "—", count: 4 },
    { eventId: "333", format: "ao5", score: 10_000, label: "00:10.00", count: 5 },
    { eventId: "333mbf", format: "best_of_3", score: 0, label: "0 điểm", count: 1 },
    { eventId: "333mbf", format: "best_of_3", score: null, label: "DNF", count: 1 },
  ])("labels the total $eventId $format result distinctly: $label", ({ eventId, format, score, label, count }) => {
    const date = new Date("2026-08-28T10:00:00Z");
    const results = Array.from({ length: count }, (_, index) => ({
      roundId: index + 1, roundSequence: index + 1, accountId: 42, displayName: "An", avatarUrl: null,
      elapsedMs: 10_000, inspectionMs: 0, submittedAt: date,
      penalty: score === null && (eventId === "333mbf" || index === 1 || index === 3) ? "DNF" : "none",
      multiBlindScore: eventId === "333mbf" ? (score === null ? -3 : score) : null,
      multiBlindAttempted: eventId === "333mbf" ? (score === null ? 5 : 4) : null,
      multiBlindSolved: eventId === "333mbf" ? (score === null ? 1 : 2) : null,
    }));
    mocks.routeMatch = true;
    mocks.routeParams = { accountId: "42" };
    mocks.playerHistory = { isLoading: false, isError: false, data: [{
      room: { id: 7, name: "Trận cuối tuần", eventId, format, updatedAt: date },
      joinedAt: date, roundLimit: eventId === "333mbf" ? 1 : 5, myRank: 1, myScore: score,
      standings: [{ accountId: 42, displayName: "An", avatarUrl: null, score, lastResult: results.at(-1) }],
      results,
    }] };
    render(<CompetitionLeaderboard />);
    expect(within(screen.getByText(/Kết quả tổng/)).getByText(label, { exact: true })).toBeInTheDocument();
  });

  it("hiển thị chi tiết các vòng và bảng xếp hạng của một phòng", () => {
    mocks.routeMatch = true;
    mocks.routeParams = { accountId: "42" };
    mocks.playerHistory = { data: [{ room: { id: 7, code: "ROOM42", name: "Trận cuối tuần", eventId: "333", format: "ao5", updatedAt: new Date("2026-08-28T12:00:00Z") }, joinedAt: new Date("2026-08-28T10:00:00Z"), roundLimit: 5, myRank: 1, myScore: 9_500, standings: [{ accountId: 42, displayName: "An", avatarUrl: null, lastResult: { elapsedMs: 9_500, penalty: "none" } }, { accountId: 8, displayName: "Bình", avatarUrl: null, lastResult: { elapsedMs: 10_500, penalty: "none" } }], results: [{ roundId: 1, roundSequence: 1, accountId: 42, displayName: "An", avatarUrl: null, elapsedMs: 9_000, inspectionMs: 8_000, penalty: "none", submittedAt: new Date("2026-08-28T10:01:00Z") }] }], isLoading: false, isError: false };
    render(<CompetitionLeaderboard />);

    expect(screen.getByRole("heading", { name: "Lịch sử thi đấu của An" })).toBeInTheDocument();
    expect(screen.getByText("Trận cuối tuần")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Quan sát" })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /00:09\.00.*8\.0 giây/ })).toBeInTheDocument();
    expect(screen.getByText("Bình")).toBeInTheDocument();
  });
});
