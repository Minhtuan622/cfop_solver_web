// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/trpc", async () =>
  (await import("@/test/trpcMock")).trpcModule({ cfopAccount: { wca: { myCompetitions: { useQuery: () => ({ data: null }) } } } })
);
vi.mock("@tanstack/react-query", async importOriginal =>
  (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>())
);

import { MoreSheetNotifications, SHEET_NOTIFICATION_ROWS } from "./MoreSheetNotifications";
import type { NotificationCenter } from "./AlertBell";

const item = (id: number) => ({
  id,
  kind: "follow" as const,
  count: 1,
  snippet: "",
  updatedAt: Date.now() - id * 60_000,
  read: false,
  actor: { id: 100 + id, displayName: `Người ${id}`, avatarUrl: "" },
  ref: { postGroupId: null, groupId: null, groupName: null, roomCode: null, conversationId: null },
});

function center(count: number): NotificationCenter {
  return {
    accountId: 1,
    unread: count,
    markAllRead: vi.fn(),
    community: { signedIn: true, items: Array.from({ length: count }, (_, i) => item(i + 1)), unread: count, loading: false, failed: false, markAllRead: vi.fn() },
    feed: { events: [], unread: 0, markAllRead: vi.fn(), prefs: { wcaId: null }, setPrefs: vi.fn(), loading: false, failed: false },
  } as unknown as NotificationCenter;
}

describe("MoreSheetNotifications", () => {
  afterEach(cleanup);

  it("hiện vài dòng đầu rồi mở hết khi bấm xem thêm", async () => {
    const onNavigate = vi.fn();
    render(<MoreSheetNotifications center={center(6)} onNavigate={onNavigate} onOpenSettings={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Thông báo, 6 chưa đọc" })).toBeTruthy();
    expect(screen.getAllByRole("link")).toHaveLength(SHEET_NOTIFICATION_ROWS);
    await userEvent.click(screen.getByRole("button", { name: "Xem thêm 2 thông báo" }));
    expect(screen.getAllByRole("link")).toHaveLength(6);
    await userEvent.click(screen.getAllByRole("link")[0]);
    expect(onNavigate).toHaveBeenCalled();
  });

  it("mở cài đặt thông báo", async () => {
    const onOpenSettings = vi.fn();
    render(<MoreSheetNotifications center={center(1)} onNavigate={vi.fn()} onOpenSettings={onOpenSettings} />);
    await userEvent.click(screen.getByRole("button", { name: "Cài đặt thông báo" }));
    expect(onOpenSettings).toHaveBeenCalled();
  });
});
