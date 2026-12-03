import { describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "../../../server/routers";
import { TRPCProvider, useTRPC } from "./trpc";

function setup(respond: (url: string) => unknown) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify(respond(String(input)))));
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const client = createTRPCClient<AppRouter>({
    links: [httpBatchLink({ url: "http://localhost/api/trpc", transformer: superjson, fetch: fetchMock as unknown as typeof fetch })],
  });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, createElement(TRPCProvider, { trpcClient: client, queryClient, children }));
  return { fetchMock, wrapper };
}

const ok = (data: unknown) => [{ result: { data: superjson.serialize(data) } }];

describe("tRPC trên @trpc/tanstack-react-query", () => {
  it("queryOptions gọi đúng thủ tục kèm input và trả dữ liệu đã giải mã", async () => {
    const { fetchMock, wrapper } = setup(() => ok({ dateKey: "2026-11-29", total: 0, top: [], myRank: null }));
    const { result } = renderHook(() => useQuery(useTRPC().daily.leaderboard.queryOptions({ eventId: "333" })), { wrapper });
    await waitFor(() => expect(result.current.data?.dateKey).toBe("2026-11-29"));
    const url = decodeURIComponent(String(fetchMock.mock.calls[0][0]));
    expect(url).toContain("daily.leaderboard");
    expect(url).toContain('"eventId":"333"');
  });

  it("invalidateQueries với queryFilter làm truy vấn đó tải lại", async () => {
    const { fetchMock, wrapper } = setup(() => ok({ streak: 0, bestStreak: 0, totalDays: 0, recent: [] }));
    const { result } = renderHook(
      () => {
        const trpc = useTRPC();
        return { query: useQuery(trpc.daily.me.queryOptions()), queryClient: useQueryClient(), trpc };
      },
      { wrapper }
    );
    await waitFor(() => expect(result.current.query.data).toBeTruthy());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => {
      await result.current.queryClient.invalidateQueries(result.current.trpc.daily.me.queryFilter());
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  it("mutationOptions gửi POST tới thủ tục và gọi onSuccess", async () => {
    const { fetchMock, wrapper } = setup(() => ok({ dateKey: "2026-11-29" }));
    const onSuccess = vi.fn();
    const { result } = renderHook(() => useMutation(useTRPC().daily.submit.mutationOptions({ onSuccess })), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ eventId: "333", elapsedMs: 9000, penalty: "none", inspectionMs: 0 });
    });
    expect(onSuccess).toHaveBeenCalled();
    expect(String(fetchMock.mock.calls[0][0])).toContain("daily.submit");
    expect((fetchMock.mock.calls[0][1] as RequestInit).method).toBe("POST");
  });
});
