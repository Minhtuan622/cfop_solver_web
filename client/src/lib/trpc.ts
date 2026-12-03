import { createTRPCContext } from "@trpc/tanstack-react-query";
import type { AppRouter } from "../../../server/routers";

/**
 * Điểm vào tRPC cho client: `useTRPC()` trả về proxy tạo `queryOptions`, `mutationOptions` và
 * `queryFilter`, dùng thẳng với `useQuery`, `useMutation`, `useQueryClient` của TanStack Query.
 * Mọi call backend vẫn đi qua tRPC; không có wrapper fetch riêng.
 */
export const { TRPCProvider, useTRPC } = createTRPCContext<AppRouter>();
