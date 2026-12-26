import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SignedInChatDock } from "./SignedInChatDock";

const state = vi.hoisted(() => ({
  account: undefined as { id: number } | null | undefined,
  importCount: 0,
  mount: vi.fn(),
  unmount: vi.fn(),
}));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: state.account }) }));
vi.mock("@/lib/trpc", () => ({ useTRPC: () => ({ cfopAccount: { me: { queryOptions: vi.fn() } } }) }));
vi.mock("./ChatDock", async () => {
  const { useEffect } = await import("react");
  state.importCount += 1;
  return { ChatDock: function TestChatDock() {
    useEffect(() => {
      state.mount();
      return () => state.unmount();
    }, []);
    return <div data-testid="chat-dock" />;
  } };
});

afterEach(cleanup);

it("does not import the dock while the account is unknown or signed out, and mounts/unmounts on auth changes", async () => {
  const view = render(<SignedInChatDock />);
  expect(state.importCount).toBe(0);
  expect(screen.queryByTestId("chat-dock")).toBeNull();

  state.account = null;
  view.rerender(<SignedInChatDock />);
  expect(state.importCount).toBe(0);
  expect(state.mount).not.toHaveBeenCalled();

  state.account = { id: 42 };
  view.rerender(<SignedInChatDock />);
  expect(await screen.findByTestId("chat-dock")).toBeTruthy();
  expect(state.importCount).toBe(1);
  expect(state.mount).toHaveBeenCalledTimes(1);

  state.account = null;
  view.rerender(<SignedInChatDock />);
  expect(screen.queryByTestId("chat-dock")).toBeNull();
  expect(state.unmount).toHaveBeenCalledTimes(1);

  state.account = { id: 42 };
  view.rerender(<SignedInChatDock />);
  expect(await screen.findByTestId("chat-dock")).toBeTruthy();
  expect(state.importCount).toBe(1);
  expect(state.mount).toHaveBeenCalledTimes(2);
});
