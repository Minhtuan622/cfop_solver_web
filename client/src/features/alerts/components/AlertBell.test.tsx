// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const feed = vi.hoisted(() => ({
  data: [
    {
      id: 7,
      createdAt: Date.now() - 120_000,
      payload: { kind: "record", tag: "WR", type: "single", eventId: "333", value: 350, personName: "Max Park", wcaId: null, countryIso2: "US", continentId: "_North America", competitionId: "Open2026", competitionName: "Open 2026" },
    },
  ],
}));

vi.mock("@/lib/trpc", async () =>
  (await import("@/test/trpcMock")).trpcModule({
      alerts: { feed: { useQuery: () => ({ data: feed.data, isLoading: false, isError: false }) } },
      cfopAccount: { me: { useQuery: () => ({ data: null }) }, wca: { myCompetitions: { useQuery: () => ({ data: null }) } } },
    })
);
vi.mock("@tanstack/react-query", async importOriginal =>
  (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>())
);

import { AlertBell } from "./AlertBell";

describe("AlertBell", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("hiện số thông báo chưa đọc và nội dung kỷ lục trong menu", async () => {
    render(<AlertBell />);
    const button = screen.getByRole("button", { name: /1/ });
    await userEvent.click(button);
    expect(await screen.findByText(/WR: 3x3x3/)).toBeTruthy();
    expect(screen.getByText(/Max Park/)).toBeTruthy();
  });

  it("đã đọc thì không còn huy hiệu", () => {
    localStorage.setItem("cfop-alert-seen-v1", "7");
    render(<AlertBell />);
    expect(screen.queryByRole("button", { name: /chưa đọc|unread/ })).toBeNull();
  });
});
