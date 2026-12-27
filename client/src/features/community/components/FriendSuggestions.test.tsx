// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { screen, within } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { FriendSuggestions } from "./FriendSuggestions";

const NO_RELATION = {
  following: false, followPending: false, followsYou: false, friend: false,
  requestSent: false, requestReceived: false, blockedByMe: false, blockedByThem: false,
};
const suggestion = (id: number, displayName: string, reasons: unknown[], mutualFriends = 0) => ({
  id, displayName, avatarUrl: "", wcaId: null, isPrivate: false, relation: NO_RELATION, reasons, mutualFriends,
});

const { state, dismiss, sendFriendRequest, provinceQuery, mutation } = vi.hoisted(() => ({
  state: { list: [] as unknown[], nearby: undefined as unknown, fetching: false },
  provinceQuery: vi.fn(),
  dismiss: vi.fn(),
  sendFriendRequest: vi.fn(),
  mutation: (mutate: (...args: unknown[]) => unknown = () => undefined) => () => ({ mutate, isPending: false, variables: undefined }),
}));

vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
  social: {
    suggestions: { useQuery: () => ({ isPending: false, isError: false, data: state.list }) },
    provinceSuggestions: { useQuery: () => {
      provinceQuery();
      return { isPending: false, isFetching: state.fetching, isError: false, data: state.nearby };
    } },
    dismissSuggestion: { useMutation: mutation(dismiss) },
    sendFriendRequest: { useMutation: mutation(sendFriendRequest) },
    ...Object.fromEntries(
      ["report", "follow", "unfollow", "respondFollowRequest", "removeFollower", "cancelFriendRequest", "respondFriendRequest", "unfriend", "block", "unblock"]
        .map(name => [name, { useMutation: mutation() }])
    ),
  },
}));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));

const view = (discoverByProvince = false, language = "vi") => {
  localStorage.setItem("cfop-language", language);
  return render(<LanguageProvider><FriendSuggestions discoveryAccountId={discoverByProvince ? 1 : undefined} /></LanguageProvider>);
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  state.nearby = undefined;
  state.fetching = false;
});

describe("FriendSuggestions", () => {
  it("says why each person is suggested", () => {
    state.list = [
      suggestion(2, "Quốc Bảo", [{ kind: "competition", competitionId: "MasterCube2026", name: "Master Cube HCMC 2026", count: 3 }], 2),
      suggestion(3, "Minh Anh", [{ kind: "group", groupId: 7, name: "CLB Rubik Sài Gòn", count: 1 }]),
      suggestion(4, "Hải", [{ kind: "province", province: "ho-chi-minh" }]),
    ];
    view();
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("2 bạn chung · Cùng thi Master Cube HCMC 2026 và 2 giải khác");
    expect(items[1]).toHaveTextContent("Cùng nhóm CLB Rubik Sài Gòn");
    expect(items[2]).toHaveTextContent(/Cùng ở (TP\. )?Hồ Chí Minh/);
  });

  it("sends a friend request or hides the person", () => {
    state.list = [suggestion(2, "Quốc Bảo", [{ kind: "province", province: "ha-noi" }])];
    view();
    fireEvent.click(screen.getByRole("button", { name: /Kết bạn/ }));
    expect(sendFriendRequest).toHaveBeenCalledWith({ accountId: 2 });
    fireEvent.click(screen.getByRole("button", { name: "Ẩn Quốc Bảo khỏi gợi ý" }));
    expect(dismiss).toHaveBeenCalledWith({ accountId: 2 });
  });

  it("loads same-province suggestions only on explicit filter selection and retains the existing all-suggestions list", () => {
    state.list = [suggestion(2, "Minh Anh", [{ kind: "group", groupId: 1, name: "CLB", count: 1 }])];
    state.nearby = { viewerId: 1, status: "ready", people: [suggestion(4, "Hải", [{ kind: "province", province: "ha-noi" }])] };
    view(true);
    expect(provinceQuery).not.toHaveBeenCalled();
    expect(screen.getByText("Minh Anh")).toBeInTheDocument();
    const filter = screen.getByRole("button", { name: "Cùng tỉnh/thành" });
    expect(filter).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(filter);
    expect(provinceQuery).toHaveBeenCalled();
    expect(filter).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Hải")).toBeInTheDocument();
    expect(screen.queryByText("Minh Anh")).not.toBeInTheDocument();
    expect(screen.getByText(/Cùng ở Hà Nội/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ẩn Hải khỏi gợi ý" }));
    expect(dismiss).toHaveBeenCalledWith({ accountId: 4 });
    fireEvent.click(screen.getByRole("button", { name: "Tất cả gợi ý" }));
    expect(screen.getByText("Minh Anh")).toBeInTheDocument();
    expect(screen.queryByText("Hải")).not.toBeInTheDocument();
  });

  it("explains the explicit privacy opt-in in English, even when general suggestions are empty", () => {
    state.list = [];
    state.nearby = { viewerId: 1, status: "unavailable", people: [] };
    view(true, "en");
    expect(provinceQuery).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Same province/city" }));
    expect(screen.getByText(/This is optional/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Privacy settings" })).toHaveAttribute("href", "/settings?group=privacy");
    expect(screen.queryByRole("button", { name: "Add friend" })).not.toBeInTheDocument();
    expect(sendFriendRequest).not.toHaveBeenCalled();
  });

  it("does not show stale province suggestions while checking fresh privacy state", () => {
    state.list = [];
    state.nearby = { viewerId: 1, status: "ready", people: [suggestion(4, "Hải", [{ kind: "province", province: "ha-noi" }])] };
    const { rerender } = view(true);
    fireEvent.click(screen.getByRole("button", { name: "Cùng tỉnh/thành" }));
    expect(screen.getByText("Hải")).toBeInTheDocument();
    state.fetching = true;
    rerender(<LanguageProvider><FriendSuggestions discoveryAccountId={1} /></LanguageProvider>);
    expect(screen.getByRole("status")).toHaveTextContent("Đang tải");
    expect(screen.queryByText("Hải")).not.toBeInTheDocument();
    state.fetching = false;
    state.nearby = { viewerId: 1, status: "unavailable", people: [] };
    rerender(<LanguageProvider><FriendSuggestions discoveryAccountId={1} /></LanguageProvider>);
    expect(screen.getByRole("link", { name: "Mở cài đặt riêng tư" })).toBeInTheDocument();
    expect(screen.queryByText("Hải")).not.toBeInTheDocument();
  });

  it("refuses a cached province response for another signed-in account", () => {
    state.list = [];
    state.nearby = { viewerId: 1, status: "ready", people: [suggestion(4, "Hải", [{ kind: "province", province: "ha-noi" }])] };
    const { rerender } = view(true, "en");
    fireEvent.click(screen.getByRole("button", { name: "Same province/city" }));
    expect(screen.getByText("Hải")).toBeInTheDocument();
    rerender(<LanguageProvider><FriendSuggestions discoveryAccountId={2} /></LanguageProvider>);
    expect(screen.queryByText("Hải")).not.toBeInTheDocument();
    expect(screen.getByText(/The account changed/)).toBeInTheDocument();
    state.nearby = { viewerId: 2, status: "unavailable", people: [] };
    rerender(<LanguageProvider><FriendSuggestions discoveryAccountId={2} /></LanguageProvider>);
    expect(screen.getByRole("link", { name: "Open Privacy settings" })).toBeInTheDocument();
    expect(screen.queryByText("Hải")).not.toBeInTheDocument();
  });

  it("does not claim that a limited suggestion list contains every cuber in the province", () => {
    state.list = [];
    state.nearby = { viewerId: 1, status: "ready", people: [] };
    view(true);
    fireEvent.click(screen.getByRole("button", { name: "Cùng tỉnh/thành" }));
    expect(screen.getByRole("status")).toHaveTextContent(/Danh sách có giới hạn/);
    expect(screen.queryByRole("link", { name: "Mở cài đặt riêng tư" })).not.toBeInTheDocument();
  });

  it("shows nothing when there is nobody to suggest", () => {
    state.list = [];
    view();
    expect(screen.queryByText("Gợi ý kết bạn")).not.toBeInTheDocument();
  });
});
