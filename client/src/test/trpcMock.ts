import { useMemo } from "react";
import type * as ReactQuery from "@tanstack/react-query";

/**
 * Giả lập `@/lib/trpc` trong test component. Test mô tả từng thủ tục bằng `useQuery`/`useMutation`
 * trả dữ liệu giả (và tuỳ chọn `useUtils` cho `invalidate`); helper dựng `useTRPC()` trả
 * `queryOptions`/`mutationOptions`/`queryFilter` gắn các hàm đó, còn `reactQueryModule` làm cho
 * `useQuery`/`useMutation`/`useQueryClient` của TanStack gọi lại chúng. Dùng cả hai trong `vi.mock`:
 *
 *   vi.mock("@/lib/trpc", async () => (await import("@/test/trpcMock")).trpcModule({ ... }));
 *   vi.mock("@tanstack/react-query", async importOriginal =>
 *     (await import("@/test/trpcMock")).reactQueryModule(await importOriginal()));
 */
type Node = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const walk = (root: unknown, path: readonly string[]) =>
  path.reduce<any>((node, key) => node?.[key], root); // eslint-disable-line @typescript-eslint/no-explicit-any

export function trpcModule(shape: Node) {
  const make = (path: readonly string[]): unknown =>
    new Proxy(() => undefined, {
      get(_target, key) {
        if (typeof key !== "string") return undefined;
        const node = walk(shape, path);
        if (key === "queryOptions")
          return (input?: unknown, options?: unknown) => ({
            queryKey: [path, input],
            __hook: node?.useQuery,
            __args: [input, options],
          });
        if (key === "mutationOptions")
          return (options?: unknown) => ({ mutationKey: path, __hook: node?.useMutation, __args: [options] });
        if (key === "queryFilter")
          return (input?: unknown) => ({
            queryKey: [path, input],
            __invalidate: () => walk(shape.useUtils?.(), path)?.invalidate?.(input),
          });
        return make([...path, key]);
      },
    });
  const root = make([]);
  return { useTRPC: () => root, TRPCProvider: ({ children }: { children?: unknown }) => children };
}

type Marked = { __hook?: (...args: unknown[]) => unknown; __args?: unknown[]; __invalidate?: () => unknown };

export function reactQueryModule(actual: typeof ReactQuery) {
  const run = (options: Marked | undefined, fallback: () => unknown) =>
    options?.__hook ? options.__hook(...(options.__args ?? [])) : fallback();
  return {
    ...actual,
    useQuery: (options: Marked) => run(options, () => actual.useQuery(options as never)),
    useMutation: (options: Marked) => run(options, () => actual.useMutation(options as never)),
    useQueryClient: () => {
      let real: ReactQuery.QueryClient | undefined;
      try {
        real = actual.useQueryClient();
      } catch {
        real = undefined;
      }
      return useMemo(
        () => ({
          invalidateQueries: (filter?: Marked) =>
            filter?.__invalidate ? filter.__invalidate() : (real?.invalidateQueries(filter as never) ?? Promise.resolve()),
        }),
        [real]
      );
    },
  };
}
