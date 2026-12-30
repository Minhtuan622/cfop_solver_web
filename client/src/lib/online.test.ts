import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { retryFailedWhenOnline } from "./online";

describe("retryFailedWhenOnline", () => {
  it("có mạng lại thì tải lại phần đang lỗi, không đụng phần đã có dữ liệu", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let down = true;
    const broken = vi.fn(async () => { if (down) throw new Error("Failed to fetch"); return "xong"; });
    const fine = vi.fn(async () => "có sẵn");
    const stops = [["a", broken], ["b", fine]].map(([key, queryFn]) => new QueryObserver(client, { queryKey: [key], queryFn: queryFn as () => Promise<string>, staleTime: Infinity }).subscribe(() => undefined));
    const stop = retryFailedWhenOnline(client);
    await vi.waitFor(() => expect(client.getQueryState(["a"])?.status).toBe("error"));
    await vi.waitFor(() => expect(client.getQueryData(["b"])).toBe("có sẵn"));
    down = false;
    window.dispatchEvent(new Event("online"));
    await vi.waitFor(() => expect(client.getQueryData(["a"])).toBe("xong"));
    expect(fine).toHaveBeenCalledTimes(1);
    stop();
    stops.forEach(end => end());
  });
});
