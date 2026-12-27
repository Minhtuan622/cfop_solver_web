import { eq } from "drizzle-orm";
import { cfopRankedGuard } from "../../drizzle/schema";
import type { requireDb } from "./core";

type Db = Awaited<ReturnType<typeof requireDb>>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Shared exclusion boundary. Must be the first lock in any participating
 * transaction, never acquired from a room/edge/account-first path. No
 * network work under guard. Missing seed disables ranked; privacy writers
 * need not reject a block merely because ranked is unavailable. */
export async function lockRankedGuard(tx: Tx): Promise<boolean> {
  const [guard] = await tx.select().from(cfopRankedGuard)
    .where(eq(cfopRankedGuard.id, 1)).for("update");
  return !!guard;
}
