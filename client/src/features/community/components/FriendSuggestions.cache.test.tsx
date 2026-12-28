// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { FriendSuggestions } from "./FriendSuggestions";

const fake = vi.hoisted(() => {
  const person = (id: number, displayName: string) => ({
    id, displayName, avatarUrl: "", wcaId: null, isPrivate: false,
    relation: { following: false, followPending: false, followsYou: false, friend: false, requestSent: false, requestReceived: false, blockedByMe: false, blockedByThem: false },
    mutualFriends: 0, reasons: [{ kind: "province", province: "ha-noi" }],
  });
  return {
    person,
    people: [] as ReturnType<typeof person>[],
    nearbyReads: vi.fn(),
    dismiss: vi.fn(),
    request: vi.fn(),
  };
});

vi.mock("@/lib/trpc", () => {
  type Options = Record<string, unknown>;
  const pathFilter = (name?: string) => ({ queryKey: [name ? ["social", name] : ["social"]] });
  const query = (name: string, queryFn: () => Promise<unknown>) => ({
    queryOptions: (_input: unknown, options: Options) => ({ ...options, queryKey: [["social", name], { type: "query" }], queryFn }),
    pathFilter: () => pathFilter(name),
  });
  const mutation = (name: string, mutationFn: (input: { accountId: number }) => Promise<unknown>) => ({
    mutationOptions: (options: Options) => ({ ...options, mutationKey: [["social", name]], mutationFn }),
  });
  const noop = async () => ({ ok: true });
  const remove = async (input: { accountId: number }, record: typeof fake.dismiss) => {
    record(input);
    fake.people = fake.people.filter(person => person.id !== input.accountId);
    return { ok: true };
  };
  const social = {
    pathFilter: () => pathFilter(),
    suggestions: query("suggestions", async () => fake.people),
    provinceSuggestions: query("provinceSuggestions", async () => {
      fake.nearbyReads();
      return { viewerId: 1, status: "ready", people: fake.people };
    }),
    dismissSuggestion: mutation("dismissSuggestion", input => remove(input, fake.dismiss)),
    sendFriendRequest: mutation("sendFriendRequest", input => remove(input, fake.request)),
    ...Object.fromEntries(["report", "follow", "unfollow", "respondFollowRequest", "removeFollower", "cancelFriendRequest", "respondFriendRequest", "unfriend", "block", "unblock"]
      .map(name => [name, mutation(name, noop)])),
  };
  return { useTRPC: () => ({ social }) };
});

let client: QueryClient;
beforeEach(() => {
  localStorage.setItem("cfop-language", "en");
  fake.people = [fake.person(2, "First demo"), fake.person(3, "Second demo")];
  fake.nearbyReads.mockClear();
  fake.dismiss.mockClear();
  fake.request.mockClear();
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});
afterEach(() => { cleanup(); client.clear(); onlineManager.setOnline(true); vi.restoreAllMocks(); });

describe("live province suggestion cache", () => {
  it("does not display cached location suggestions while a requested freshness check is paused offline", async () => {
    const user = userEvent.setup();
    render(<QueryClientProvider client={client}><LanguageProvider><FriendSuggestions discoveryAccountId={1} /></LanguageProvider></QueryClientProvider>);
    await screen.findByText("First demo");
    await user.click(screen.getByRole("button", { name: "Same province/city" }));
    await screen.findByText("First demo");
    const provinceKey = [["social", "provinceSuggestions"], { type: "query" }];
    const reads = fake.nearbyReads.mock.calls.length;
    act(() => { onlineManager.setOnline(false); });
    fake.people = [];
    await act(async () => { await client.invalidateQueries({ queryKey: provinceKey }); });
    await waitFor(() => expect(client.getQueryState(provinceKey)?.fetchStatus).toBe("paused"));
    expect(fake.nearbyReads).toHaveBeenCalledTimes(reads);
    expect.soft(screen.queryByText("First demo")).not.toBeInTheDocument();
    expect.soft(screen.queryByText("Second demo")).not.toBeInTheDocument();
    expect.soft(screen.queryByText("You're offline")).toBeInTheDocument();
    act(() => { onlineManager.setOnline(true); });
    await screen.findByText(/No new matching suggestions/);
    expect(fake.nearbyReads.mock.calls.length).toBeGreaterThan(reads);
    expect(screen.queryByText("First demo")).not.toBeInTheDocument();
  });

  it("waits for reconnection before first loading the opt-in list", async () => {
    onlineManager.setOnline(false);
    const user = userEvent.setup();
    render(<QueryClientProvider client={client}><LanguageProvider><FriendSuggestions discoveryAccountId={1} /></LanguageProvider></QueryClientProvider>);
    await user.click(screen.getByRole("button", { name: "Same province/city" }));
    expect(await screen.findByText("You're offline")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add friend" })).not.toBeInTheDocument();
    expect(fake.nearbyReads).not.toHaveBeenCalled();
    act(() => { onlineManager.setOnline(true); });
    expect(await screen.findByText("First demo")).toBeInTheDocument();
    expect(screen.queryByText("You're offline")).not.toBeInTheDocument();
  });

  it("dismisses and sends a friend request through existing actions, then refreshes both suggestion lists", async () => {
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const user = userEvent.setup();
    render(<QueryClientProvider client={client}><LanguageProvider><FriendSuggestions discoveryAccountId={1} /></LanguageProvider></QueryClientProvider>);
    await screen.findByText("First demo");
    expect(fake.nearbyReads).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Same province/city" }));
    await screen.findByText("First demo");
    await user.click(screen.getByRole("button", { name: "Hide First demo from suggestions" }));
    await waitFor(() => expect(screen.queryByText("First demo")).not.toBeInTheDocument());
    expect(fake.dismiss).toHaveBeenCalledWith({ accountId: 2 });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [["social", "suggestions"]] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [["social", "provinceSuggestions"]] });
    await screen.findByText("Second demo");
    await user.click(screen.getByRole("button", { name: "Add friend" }));
    await screen.findByText(/No new matching suggestions/);
    expect(fake.request).toHaveBeenCalledWith({ accountId: 3 });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [["social"]] });
    expect(fake.nearbyReads.mock.calls.length).toBeGreaterThanOrEqual(3);
  });
});
