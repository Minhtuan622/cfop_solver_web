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

const community = vi.hoisted(() => ({
  me: null as null | { id: number },
  unread: 0,
  items: [] as unknown[],
  markRead: vi.fn(),
}));

vi.mock("@/lib/trpc", async () =>
  (await import("@/test/trpcMock")).trpcModule({
      alerts: {
        feed: { useQuery: () => ({ data: feed.data, isLoading: false, isError: false }) },
        updatePrefs: { useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(async () => ({})) }) },
      },
      cfopAccount: {
        me: { useQuery: () => ({ data: community.me, isSuccess: true }) },
        wca: { myCompetitions: { useQuery: () => ({ data: null }) } },
      },
      notifications: {
        unreadCount: { useQuery: () => ({ data: community.me ? community.unread : undefined }) },
        list: { useQuery: () => ({ data: community.me ? community.items : undefined, isLoading: false, isError: false }) },
        markRead: { useMutation: () => ({ mutate: community.markRead }) },
      },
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
    community.me = null;
    community.unread = 0;
    community.items = [];
    community.markRead.mockClear();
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

  it("đăng nhập thì gộp thông báo cộng đồng vào chuông và đóng chuông thì đánh dấu đã đọc", async () => {
    localStorage.setItem("cfop-alert-seen-v1", "7");
    community.me = { id: 1 };
    community.unread = 2;
    community.items = [
      {
        id: 3,
        kind: "like",
        count: 2,
        snippet: "Sub 10 rồi",
        updatedAt: Date.now() - 60_000,
        read: false,
        actor: { id: 5, displayName: "Lan", avatarUrl: null },
        ref: { postGroupId: null, groupId: null, groupName: null, roomCode: null, conversationId: null },
      },
    ];
    render(<AlertBell />);
    const button = screen.getByRole("button", { name: /2/ });
    await userEvent.click(button);
    expect(await screen.findByText(/Lan/)).toBeTruthy();
    expect(screen.getByText(/1 người khác/)).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(community.markRead).toHaveBeenCalledWith({});
  });
});
