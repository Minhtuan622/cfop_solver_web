// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { GroupsPanel } from "./Groups";

const f = vi.hoisted(() => ({ mine: vi.fn(), search: vi.fn() }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en", t: (key: string) => key }) }));
vi.mock("@/lib/trpc", () => ({
  useTRPC: () => ({ groups: {
    pathFilter: () => ({}),
    mine: { queryOptions: (_i: unknown, o: object) => ({ ...o, queryKey: ["mine"], queryFn: f.mine }) },
    search: { queryOptions: (i: { query: string; excludeJoined?: boolean }, o: object) => ({ ...o, queryKey: ["search", i.query, i.excludeJoined], queryFn: f.search }) },
    invites: { queryOptions: (_i: unknown, o: object) => ({ ...o, queryKey: ["invites"], queryFn: async () => [] }) },
    join: { mutationOptions: (o: object) => o }, dismissInvite: { mutationOptions: (o: object) => o },
  } }),
}));
afterEach(() => { cleanup(); vi.resetAllMocks(); });
const group = { id: 11, name: "Club A", description: "", joinPolicy: "open", memberCount: 2, role: "member" };
const deferred = <T,>() => { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done; }); return { promise, resolve }; };

it("opts into discovery before the cap, including when a user already belongs to 20 clubs", async () => {
  const own = Array.from({ length: 20 }, (_, index) => ({ ...group, id: 100 + index, name: `Joined club ${index}` }));
  const candidate = { ...group, id: 999, name: "Eligible club", memberCount: 1 };
  f.mine.mockResolvedValue(own);
  f.search.mockImplementation(async ({ queryKey }: { queryKey: unknown[] }) => queryKey[2] === true ? [candidate] : own);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    render(<QueryClientProvider client={qc}><GroupsPanel /></QueryClientProvider>);
    await screen.findByText("Eligible club", { exact: true });
    expect(f.search.mock.calls.some(call => call[0].queryKey[1] === "" && call[0].queryKey[2] === true)).toBe(true);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Eligible" } });
    await waitFor(() => expect(f.search.mock.calls.some(call => call[0].queryKey[1] === "Eligible" && call[0].queryKey[2] === true)).toBe(true));
    await screen.findByText("Eligible club", { exact: true });
    expect(screen.getAllByText("Joined club 0", { exact: true })).toHaveLength(1);
  } finally { qc.clear(); }
});

it("avoids false empty while membership refresh is pending, retaining local stale duplicate exclusion", async () => {
  const a = group, b = { ...group, id: 12, name: "Club B" };
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const minePending = deferred<typeof a[]>(), searchPending = deferred<typeof a[]>();
  f.mine.mockReturnValue(minePending.promise);
  f.search.mockReturnValue(searchPending.promise);
  qc.setQueryData(["mine"], [a]);
  qc.setQueryData(["search", "", true], [a]);
  try {
    render(<QueryClientProvider client={qc}><GroupsPanel /></QueryClientProvider>);
    expect(screen.getByText("groups.search.noOther")).toBeTruthy();
    await act(async () => { void qc.invalidateQueries({ queryKey: ["mine"] }); });
    await waitFor(() => expect(screen.queryByText("groups.search.noOther")).toBeNull());
    expect(screen.getByText("community.loading")).toBeTruthy();
    await act(async () => { minePending.resolve([]); });
    await waitFor(() => expect(screen.getByText("groups.mine.empty")).toBeTruthy());
    expect(screen.getAllByText("Club A", { exact: true })).toHaveLength(1);
    await act(async () => { qc.setQueryData(["mine"], [a]); void qc.invalidateQueries({ queryKey: ["search"] }); });
    await waitFor(() => expect(screen.queryByText("groups.search.noOther")).toBeNull());
    expect(screen.getAllByText("Club A", { exact: true })).toHaveLength(1);
    await act(async () => { searchPending.resolve([b]); });
    await screen.findByText("Club B", { exact: true });
    expect(screen.getAllByText("Club A", { exact: true })).toHaveLength(1);
  } finally { qc.clear(); }
});
