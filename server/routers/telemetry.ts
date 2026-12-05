import { z } from "zod";
import { VITAL_NAMES, rateVital } from "../../shared/telemetry";
import { publicProcedure, rateLimitMiddleware, router } from "../_core/trpc";

const routeInput = z.string().min(1).max(40).regex(/^\/[a-z0-9-]*$/);

const reportInput = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("vital"),
    route: routeInput,
    name: z.enum(VITAL_NAMES),
    value: z.number().finite().min(0).max(600_000),
    mobile: z.boolean(),
  }),
  z.object({
    kind: z.literal("error"),
    route: routeInput,
    message: z.string().max(200),
  }),
]);

// Anonymous by design: nothing here is stored with an address, account or identifier.
// Each report becomes one structured log line, which the host's log search can aggregate.
export const telemetryRouter = router({
  report: publicProcedure
    .input(reportInput)
    .use(rateLimitMiddleware("telemetry", () => ""))
    .mutation(({ input }) => {
      const line =
        input.kind === "vital"
          ? { ...input, rating: rateVital(input.name, input.value) }
          : input;
      console.log(`[telemetry] ${JSON.stringify(line)}`);
      return { ok: true as const };
    }),
});
