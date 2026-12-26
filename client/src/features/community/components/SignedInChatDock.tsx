import { lazy, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";

const ChatDock = lazy(() => import("./ChatDock").then(module => ({ default: module.ChatDock })));

/** Wait for confirmed sign-in before loading the feature. The navbar and sync
 * already observe this same cached account query; guests have no dock. */
export function SignedInChatDock() {
  const trpc = useTRPC();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 60_000, retry: false }));
  if (!account.data) return null;
  return <Suspense fallback={null}><ChatDock /></Suspense>;
}
