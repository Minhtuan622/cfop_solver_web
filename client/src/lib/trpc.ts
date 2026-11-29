import { useMemo, type ReactNode, createElement } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseMutationOptions,
  type UseMutationResult,
  type UseQueryOptions,
  type UseQueryResult,
} from "@tanstack/react-query";
import { createTRPCClient, type CreateTRPCClientOptions, type TRPCClientErrorLike } from "@trpc/client";
import { createTRPCContext } from "@trpc/tanstack-react-query";
import type { inferRouterInputs, inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";

/**
 * Lớp tương thích: giữ API `trpc.<nhóm>.<hàm>.useQuery/useMutation` và `trpc.useUtils()` đang dùng khắp
 * nơi, nhưng chạy trên `@trpc/tanstack-react-query` (gói `@trpc/react-query` cũ đã bị tRPC đánh dấu
 * deprecated). Mọi call backend vẫn đi qua tRPC; không có wrapper fetch riêng.
 */
const { TRPCProvider, useTRPC } = createTRPCContext<AppRouter>();

type Inputs = inferRouterInputs<AppRouter>;
type Outputs = inferRouterOutputs<AppRouter>;
type TrpcError = TRPCClientErrorLike<AppRouter>;
type Proxy_ = ReturnType<typeof useTRPC>;

type QueryOptions<O> = Omit<UseQueryOptions<O, TrpcError, O>, "queryKey" | "queryFn">;
type OptionalInput<I> = [I] extends [void | undefined] ? true : undefined extends I ? true : false;

type QueryHook<I, O> = {
  useQuery: (...args: OptionalInput<I> extends true
    ? [input?: I, options?: QueryOptions<O>]
    : [input: I, options?: QueryOptions<O>]) => UseQueryResult<O, TrpcError>;
};
type MutationHook<I, O> = {
  useMutation: (options?: Omit<UseMutationOptions<O, TrpcError, I>, "mutationFn" | "mutationKey">) => UseMutationResult<O, TrpcError, I>;
};

type Hooks<P, I, O> = P extends { queryOptions: unknown }
  ? QueryHook<I, O>
  : P extends { mutationOptions: unknown }
    ? MutationHook<I, O>
    : { [K in keyof P & keyof I & keyof O]: Hooks<P[K], I[K], O[K]> };

type Invalidators<P, I> = P extends { queryFilter: unknown }
  ? { invalidate: (input?: I) => Promise<void> }
  : P extends { mutationOptions: unknown }
    ? never
    : { [K in keyof P & keyof I]: Invalidators<P[K], I[K]> };

type Facade = Hooks<Proxy_, Inputs, Outputs> & {
  useUtils: () => Invalidators<Proxy_, Inputs>;
  createClient: (options: CreateTRPCClientOptions<AppRouter>) => ReturnType<typeof createTRPCClient<AppRouter>>;
  Provider: (props: { client: ReturnType<typeof createTRPCClient<AppRouter>>; queryClient: QueryClient; children?: ReactNode }) => ReactNode;
};

type Node = Record<string, unknown>;
const walk = (root: Node, path: readonly string[]) => path.reduce<Node>((node, key) => node[key] as Node, root);

function pathProxy(path: readonly string[]): unknown {
  return new Proxy(() => undefined, {
    get(_target, key) {
      if (typeof key !== "string") return undefined;
      if (path.length === 0) {
        if (key === "useUtils") return useUtils;
        if (key === "createClient") return (options: CreateTRPCClientOptions<AppRouter>) => createTRPCClient<AppRouter>(options);
        if (key === "Provider") return Provider;
      }
      if (key === "useQuery") return (input?: unknown, options?: object) => {
        const root = useTRPC() as unknown as Node;
        const procedure = walk(root, path) as { queryOptions: (input?: unknown, options?: object) => never };
        return useQuery(procedure.queryOptions(input, options));
      };
      if (key === "useMutation") return (options?: object) => {
        const root = useTRPC() as unknown as Node;
        const procedure = walk(root, path) as { mutationOptions: (options?: object) => never };
        return useMutation(procedure.mutationOptions(options));
      };
      return pathProxy([...path, key]);
    },
  });
}

function Provider({ client, queryClient, children }: { client: ReturnType<typeof createTRPCClient<AppRouter>>; queryClient: QueryClient; children?: ReactNode }) {
  return createElement(TRPCProvider, { trpcClient: client, queryClient, children });
}

function utilsProxy(root: Node, queryClient: QueryClient, path: readonly string[]): unknown {
  return new Proxy(() => undefined, {
    get(_target, key) {
      if (typeof key !== "string") return undefined;
      if (key === "invalidate") {
        return (input?: unknown) => {
          const procedure = walk(root, path) as { queryFilter: (input?: unknown) => object };
          return queryClient.invalidateQueries(procedure.queryFilter(input));
        };
      }
      return utilsProxy(root, queryClient, [...path, key]);
    },
  });
}

function useUtils() {
  const root = useTRPC() as unknown as Node;
  const queryClient = useQueryClient();
  return useMemo(() => utilsProxy(root, queryClient, []), [root, queryClient]);
}

export const trpc = pathProxy([]) as Facade;
