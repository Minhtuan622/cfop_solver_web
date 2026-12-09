// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const revoke = vi.fn();
const revokeOthers = vi.fn();
const now = Date.now();
const sessions = [
  { id: 1, deviceType: "desktop", clientKind: "web", os: "Windows", browser: "Chrome", ipMasked: "203.0.113.x", createdAt: new Date(now), lastSeenAt: new Date(now), current: true },
  { id: 2, deviceType: "phone", clientKind: "web", os: "iOS", browser: "Safari", ipMasked: "", createdAt: new Date(now), lastSeenAt: new Date(now - 3 * 3_600_000), current: false },
  { id: 3, deviceType: "phone", clientKind: "app", os: "Android", browser: "", ipMasked: "", createdAt: new Date(now), lastSeenAt: new Date(now - 86_400_000), current: false },
];

vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
  cfopAccount: {
    me: { useQuery: () => ({ data: { id: 1 } }) },
    sessions: {
      list: { useQuery: () => ({ data: { sessions, currentDeviceType: "desktop" }, error: null, refetch: vi.fn() }) },
      revoke: { useMutation: () => ({ mutate: revoke, isPending: false, error: null }) },
      revokeOthers: { useMutation: () => ({ mutate: revokeOthers, isPending: false, error: null }) },
    },
  },
}));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));

import { AccountSessionsCard } from "./AccountSessionsCard";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AccountSessionsCard", () => {
  it("đánh dấu thiết bị hiện tại và chỉ cho đăng xuất thiết bị khác", () => {
    render(<AccountSessionsCard />);

    expect(screen.getByText("Chrome · Windows")).toBeInTheDocument();
    expect(screen.getByText("Thiết bị này")).toBeInTheDocument();
    expect(screen.getByText("App CFOP Solver")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Đăng xuất" })).toHaveLength(2);
  });

  it("đăng xuất đúng phiên được chọn", () => {
    render(<AccountSessionsCard />);

    fireEvent.click(screen.getAllByRole("button", { name: "Đăng xuất" })[0]!);

    expect(revoke).toHaveBeenCalledWith({ id: 2 });
  });

  it("hỏi xác nhận trước khi đăng xuất mọi thiết bị khác", () => {
    render(<AccountSessionsCard />);

    fireEvent.click(screen.getByRole("button", { name: "Đăng xuất các thiết bị khác" }));
    expect(revokeOthers).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: "Đăng xuất các thiết bị khác" }).at(-1)!);

    expect(revokeOthers).toHaveBeenCalledTimes(1);
  });
});
