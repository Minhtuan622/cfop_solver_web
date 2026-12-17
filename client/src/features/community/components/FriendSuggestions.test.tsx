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

const { state, dismiss, sendFriendRequest, mutation } = vi.hoisted(() => ({
  state: { list: [] as unknown[] },
  dismiss: vi.fn(),
  sendFriendRequest: vi.fn(),
  mutation: (mutate: (...args: unknown[]) => unknown = () => undefined) => () => ({ mutate, isPending: false, variables: undefined }),
}));

vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
  social: {
    suggestions: { useQuery: () => ({ isPending: false, isError: false, data: state.list }) },
    dismissSuggestion: { useMutation: mutation(dismiss) },
    sendFriendRequest: { useMutation: mutation(sendFriendRequest) },
    ...Object.fromEntries(
      ["report", "follow", "unfollow", "respondFollowRequest", "removeFollower", "cancelFriendRequest", "respondFriendRequest", "unfriend", "block", "unblock"]
        .map(name => [name, { useMutation: mutation() }])
    ),
  },
}));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));

const view = () => {
  localStorage.setItem("cfop-language", "vi");
  render(<LanguageProvider><FriendSuggestions /></LanguageProvider>);
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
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
    expect(items[0]).toHaveTextContent("Cùng thi Master Cube HCMC 2026 và 2 giải khác · 2 bạn chung");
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

  it("shows nothing when there is nobody to suggest", () => {
    state.list = [];
    view();
    expect(screen.queryByText("Gợi ý kết bạn")).not.toBeInTheDocument();
  });
});
