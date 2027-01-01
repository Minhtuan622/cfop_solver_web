import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { LanguageProvider } from "@/contexts/LanguageContext";
import Rooms from "./Rooms";

const send = vi.hoisted(() => vi.fn());
let viewerId = 1;
const roomState = (code: string) => ({
  room: { id: code === "ABCD" ? 1 : 2, code, name: `Fixture ${code}`, eventId: "333", format: "ao5", status: "waiting", currentRound: 0, multiBlindCubes: null },
  activeRound: null, canStartRound: false, isHost: false, isModerator: false, isSpectator: false,
  members: [], players: [], messages: [], moderationLogs: [], onlineSpectators: [], onlineSpectatorCount: 0, integrityFlags: [], standings: [], roundLimit: null,
});
const idle = { mutate: vi.fn(), reset: vi.fn(), isPending: false };
vi.mock("@/features/rooms", async importOriginal => ({
  ...(await importOriginal<typeof import("@/features/rooms")>()),
  RoomRoundPanel: () => null,
  RoomSidebarSheet: () => null,
  useRoomEvents: () => true,
}));
vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({
  cfopAccount: { me: { useQuery: () => ({ data: { id: viewerId } }) } },
  competition: {
    preview: { useQuery: () => ({ data: undefined }) },
    state: { useQuery: ({ code }: { code: string }) => ({ data: roomState(code), isLoading: false, isSuccess: true, dataUpdatedAt: 1 }) },
    listMine: { useQuery: () => ({ data: [] }) },
    ...Object.fromEntries(["create", "delete", "finish", "grantModerator", "join", "leave", "rematch", "removeSpectator", "revokeModerator", "guestJoin", "removePlayer", "setAllowGuests", "spectate", "startRound", "submit"].map(name => [name, { useMutation: () => idle }])),
  },
}));
vi.mock("@tanstack/react-query", async importOriginal => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>();
  const base = (await import("@/test/trpcMock")).reactQueryModule(actual);
  return {
    ...base,
    useMutation: (options: Parameters<typeof base.useMutation>[0] & { mutationKey?: string[] }) =>
      options.mutationKey?.join(".") === "competition.sendMessage"
        ? actual.useMutation({ mutationFn: send, mutationKey: options.mutationKey, ...(options.__args?.[0] as object) })
        : base.useMutation(options),
    useMutationState: () => [],
  };
});

const clients: QueryClient[] = [];
const open = () => {
  const { hook, navigate } = memoryLocation({ path: "/rooms/ABCD" });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  clients.push(client);
  const tree = () => <QueryClientProvider client={client}><LanguageProvider><Router hook={hook}><Rooms /></Router></LanguageProvider></QueryClientProvider>;
  const view = render(tree());
  return { switchRoom: (code: string) => act(() => navigate(`/rooms/${code}`)), switchViewer: (id: number) => { viewerId = id; view.rerender(tree()); } };
};
const textbox = () => screen.getByPlaceholderText(/Nhắn với người chơi|Message the players/i);
const type = (value: string) => fireEvent.change(textbox(), { target: { value } });
const submit = () => fireEvent.submit(textbox().closest("form")!);
const delayed = () => {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  send.mockImplementationOnce(() => new Promise<void>((yes, no) => { resolve = yes; reject = no; }));
  return { succeed: () => act(async () => resolve()), fail: () => act(async () => reject(new Error("fixture network error"))) };
};
beforeEach(() => { localStorage.clear(); viewerId = 1; send.mockReset(); });
afterEach(() => { cleanup(); clients.splice(0).forEach(client => client.clear()); });

describe("ordinary room chat draft continuity", () => {
  it("starts a fresh composer when switching to another room", () => {
    const view = open();
    type("Synthetic first room draft");
    expect(textbox()).toHaveValue("Synthetic first room draft");
    view.switchRoom("WXYZ");
    expect(screen.getByRole("heading", { name: "Fixture WXYZ" })).toBeInTheDocument();
    expect(textbox()).toHaveValue("");
    expect(send).not.toHaveBeenCalled();
  });
  it("starts a fresh composer when the viewer identity changes", () => {
    const view = open();
    type("Synthetic first viewer draft");
    view.switchViewer(2);
    expect(textbox()).toHaveValue("");
    expect(send).not.toHaveBeenCalled();
  });
  it("does not clear later input in the same room when a previous send completes", async () => {
    const pending = delayed();
    open();
    type("First text");
    submit();
    await waitFor(() => expect(send).toHaveBeenCalledWith({ code: "ABCD", content: "First text" }, expect.anything()));
    type("Next text");
    await pending.succeed();
    expect(textbox()).toHaveValue("Next text");
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("does not clear a fresh draft that is edited back to the same text", async () => {
    const pending = delayed();
    open();
    type("Same text");
    submit();
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    type("");
    type("Same text");
    await pending.succeed();
    expect(textbox()).toHaveValue("Same text");
  });
  it("does not report an original room's late failure in the newer room", async () => {
    const pending = delayed();
    const view = open();
    type("Original text");
    submit();
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    view.switchRoom("WXYZ");
    type("New room text");
    await pending.fail();
    expect(textbox()).toHaveValue("New room text");
    expect(screen.queryByText(/Không thể hoàn tất. Hãy thử lại.|Something went wrong. Please try again./i)).not.toBeInTheDocument();
  });
  it("does not clear a newer room/viewer's draft when the original send completes", async () => {
    const pending = delayed();
    const view = open();
    type("Original text");
    submit();
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    view.switchRoom("WXYZ");
    view.switchViewer(2);
    type("New room text");
    await pending.succeed();
    expect(textbox()).toHaveValue("New room text");
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("dismisses the previous send error on retry without showing it to another viewer", async () => {
    const failed = delayed();
    const view = open();
    type("Retry text");
    submit();
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    await failed.fail();
    const error = /Không thể hoàn tất. Hãy thử lại.|Something went wrong. Please try again./i;
    expect(screen.getByText(error)).toBeInTheDocument();
    view.switchViewer(2);
    expect(screen.queryByText(error)).not.toBeInTheDocument();
    view.switchViewer(1);
    expect(screen.queryByText(error)).not.toBeInTheDocument();
    const secondFailure = delayed();
    type("Retry text");
    submit();
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    await secondFailure.fail();
    expect(screen.getByText(error)).toBeInTheDocument();
    const retry = delayed();
    submit();
    await waitFor(() => expect(send).toHaveBeenCalledTimes(3));
    await retry.succeed();
    expect(screen.queryByText(error)).not.toBeInTheDocument();
  });
  it("retains input on failure and clears unchanged text on successful retry", async () => {
    const failed = delayed();
    open();
    type("Retry text");
    submit();
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    await failed.fail();
    expect(textbox()).toHaveValue("Retry text");
    const retry = delayed();
    submit();
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    await retry.succeed();
    await waitFor(() => expect(textbox()).toHaveValue(""));
  });
});
