// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import Admin from "./Admin";

const person = (id: number, displayName: string, lockedAt: string | null = null) => ({
  id, displayName, avatarUrl: "", wcaId: null, isPrivate: false, lockedAt,
});
const report = (id: number, extra: Record<string, unknown> = {}) => ({
  id, reporterId: 3, targetType: "comment", targetId: 40, reason: "spam", details: "Spam link bán hàng",
  status: "open", resolution: "", createdAt: new Date().toISOString(), resolvedAt: null,
  reporter: person(3, "Minh Anh"),
  target: { author: person(9, "Shop Rubik Giá Rẻ"), text: "Inbox mua cube giá sỉ", hiddenAt: null, postId: 5, gone: false },
  ...extra,
});

const { state, resolve, unlock, mutation } = vi.hoisted(() => ({
  state: { me: null as unknown, open: [] as unknown[], resolved: [] as unknown[], locked: [] as unknown[] },
  resolve: vi.fn(),
  unlock: vi.fn(),
  mutation: (mutate: (...args: unknown[]) => unknown = () => undefined) => () => ({ mutate, isPending: false }),
}));

vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
  cfopAccount: { me: { useQuery: () => ({ isPending: false, data: state.me }) } },
  admin: {
    openCount: { useQuery: () => ({ data: { count: state.open.length } }) },
    reports: { useQuery: (input: { status: "open" | "resolved" }) => ({ isPending: false, isError: false, data: state[input.status] }) },
    lockedAccounts: { useQuery: () => ({ isPending: false, isError: false, data: state.locked }) },
    resolve: { useMutation: mutation(resolve) },
    unhide: { useMutation: mutation() },
    lockAccount: { useMutation: mutation() },
    unlockAccount: { useMutation: mutation(unlock) },
  },
}));
vi.mock("@tanstack/react-query", async importOriginal => (await import("@/test/trpcMock")).reactQueryModule(await importOriginal<typeof import("@tanstack/react-query")>()));

const view = () => render(<LanguageProvider><Admin /></LanguageProvider>);

beforeEach(() => {
  localStorage.setItem("cfop-language", "vi");
  window.history.replaceState(null, "", "/admin");
  state.me = { id: 1, displayName: "Tuấn", isAdmin: true };
  state.open = [report(7)];
  state.resolved = [];
  state.locked = [];
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Admin", () => {
  it("only admins see the reports", () => {
    state.me = { id: 2, displayName: "Khách", isAdmin: false };
    view();
    expect(screen.getByText("Trang này dành cho quản trị viên")).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });

  it("shows what was reported and who reported it", () => {
    view();
    expect(screen.getByRole("tab", { name: /Đang chờ/ })).toHaveTextContent("1");
    expect(screen.getByText("Minh Anh báo cáo")).toBeInTheDocument();
    expect(screen.getByText("Inbox mua cube giá sỉ")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Shop Rubik Giá Rẻ" })).toHaveAttribute("href", "/community/u/9");
  });

  it("hides a comment or dismisses the report", () => {
    view();
    fireEvent.click(screen.getByRole("button", { name: "Ẩn nội dung" }));
    expect(resolve).toHaveBeenCalledWith({ reportId: 7, action: "hide", reason: "" });
    fireEvent.click(screen.getByRole("button", { name: "Bỏ qua" }));
    expect(resolve).toHaveBeenCalledWith({ reportId: 7, action: "dismiss", reason: "" });
  });

  it("asks before locking the author", () => {
    view();
    fireEvent.click(screen.getByRole("button", { name: "Khoá tài khoản" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Khoá tài khoản Shop Rubik Giá Rẻ?");
    fireEvent.change(screen.getByLabelText("Lý do (không bắt buộc)"), { target: { value: "Spam" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Khoá tài khoản" }).at(-1)!);
    expect(resolve).toHaveBeenCalledWith({ reportId: 7, action: "lock", reason: "Spam" });
  });

  it("lists locked accounts and unlocks them", () => {
    state.locked = [{ ...person(9, "Shop Rubik Giá Rẻ", new Date().toISOString()), email: "shop@example.com", lockReason: "Spam" }];
    view();
    fireEvent.click(screen.getByRole("tab", { name: "Tài khoản bị khoá" }));
    expect(screen.getByText("shop@example.com")).toBeInTheDocument();
    expect(screen.getByText(/^Khoá [a-zà-ỹ0-9]/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mở khoá" }));
    expect(unlock).toHaveBeenCalledWith({ accountId: 9 });
  });
});
