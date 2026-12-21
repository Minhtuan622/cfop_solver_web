import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { translate } from "@/lib/i18n";
import Daily from "./Daily";

vi.mock("@/components/common/SolveTimer", () => ({ SolveTimer: () => <div>timer</div> }));
vi.mock("@/components/common/PuzzleScramblePreview", () => ({ PuzzleScramblePreview: () => null }));
vi.mock("@/lib/trpc", async () =>
  (await import("@/test/trpcMock")).trpcModule({
    cfopAccount: { me: { useQuery: () => ({ data: undefined }) } },
    daily: {
      today: { useQuery: () => ({ data: { dateKey: "2026-12-08", events: [] }, isLoading: false }) },
      scramble: { useQuery: () => ({ data: { scramble: "R U", eventId: "333" }, isLoading: false }) },
      leaderboard: { useQuery: () => ({ data: { top: [], total: 0, myRank: null }, isLoading: false, isError: false }) },
      me: { useQuery: () => ({ data: undefined }) },
      submit: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
    feed: { create: { useMutation: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false }) } },
    groups: { mine: { useQuery: () => ({ data: undefined }) } },
  })
);
vi.mock("@tanstack/react-query", async importOriginal =>
  (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>())
);

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const setLayout = (value: unknown) => localStorage.setItem("cfop-layout-v1", JSON.stringify({ daily: value }));
const streak = () => screen.queryByRole("region", { name: translate("vi", "daily.streak") });
const board = () => screen.queryByRole("tablist", { name: translate("vi", "daily.period") });

describe("Daily bố cục tùy chỉnh", () => {
  it("shows the streak and the leaderboard by default", () => {
    render(<Daily />);
    expect(streak()).toBeTruthy();
    expect(board()).toBeTruthy();
  });

  it("hides the streak when switched off", () => {
    setLayout({ preset: "balanced", overrides: { streak: false } });
    render(<Daily />);
    expect(streak()).toBeNull();
    expect(board()).toBeTruthy();
  });

  it("hides the leaderboard when switched off", () => {
    setLayout({ preset: "balanced", overrides: { board: false } });
    render(<Daily />);
    expect(board()).toBeNull();
    expect(streak()).toBeTruthy();
  });
});
