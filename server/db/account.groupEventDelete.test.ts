import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  cfopAccounts,
  cfopGroupEvents,
  cfopGroupEventRsvps,
} from "../../drizzle/schema";

const state = vi.hoisted(() => ({
  log: [] as string[],
  updates: [] as unknown[],
  present: true,
  rejectUpdate: false,
  deadlockFailures: 0,
  rejectCommit: false,
  rejectRollback: false,
  rsvpRows: [{ eventId: 7 }, { eventId: 9 }],
}));
const tx = {
  select() {
    return {
      from(table: unknown) {
        return {
          where() {
            return {
              for: async (mode: string) => {
                state.log.push(
                  table === cfopAccounts ? `account:${mode}` : `rsvp:${mode}`
                );
                return table === cfopAccounts
                  ? state.present
                    ? [{ id: 42 }]
                    : []
                  : table === cfopGroupEventRsvps
                    ? state.rsvpRows
                    : [];
              },
            };
          },
        };
      },
    };
  },
  update(table: unknown) {
    return {
      set(values: unknown) {
        return {
          where: async () => {
            state.log.push("update");
            if (state.deadlockFailures > 0) {
              state.deadlockFailures -= 1;
              throw new Error("wrapped deadlock", {
                cause: { code: "ER_LOCK_DEADLOCK", errno: 1213 },
              });
            }
            if (state.rejectUpdate) throw new Error("fixture counter failure");
            state.updates.push({ table, values });
          },
        };
      },
    };
  },
  delete(table: unknown) {
    return {
      where: async () => {
        state.log.push(
          table === cfopAccounts ? "account:delete" : "other:delete"
        );
      },
    };
  },
};
vi.mock("./core", () => ({
  requireDb: async () => ({
    ...tx,
    transaction: async (callback: (transaction: unknown) => unknown) => {
      try {
        await callback(tx);
      } catch (error) {
        if (state.rejectRollback) throw new Error("fixture rollback failure");
        throw error;
      }
      if (state.rejectCommit)
        throw Object.assign(new Error("fixture uncertain commit"), {
          code: "ER_LOCK_DEADLOCK",
        });
    },
  }),
}));
vi.mock("./counters", () => ({
  countersTouchedBy: async () => ({
    commentPosts: [],
    likedPosts: [],
    pollOptions: [],
    groups: [],
  }),
  recountTouched: vi.fn(async () => {}),
}));
vi.mock("./suggestions", () => ({ clearWcaCompetitionLinks: vi.fn() }));
const { deleteCfopAccount } = await import("./account");
beforeEach(() => {
  state.log = [];
  state.updates = [];
  state.present = true;
  state.rejectUpdate = false;
  state.deadlockFailures = 0;
  state.rejectCommit = false;
  state.rejectRollback = false;
  state.rsvpRows = [{ eventId: 7 }, { eventId: 9 }];
});

describe("group attendance adjustment on account deletion (transaction shape; real SQL separately)", () => {
  it("reserves existing parent and RSVP rows, adjusts surviving event counters before delete", async () => {
    await deleteCfopAccount(42);
    expect(state.log).toEqual([
      "account:update",
      "rsvp:update",
      "update",
      "account:delete",
    ]);
    expect(state.updates).toEqual([
      { table: cfopGroupEvents, values: { goingCount: expect.anything() } },
    ]);
  });
  it("bounds event update batches for large RSVP histories", async () => {
    state.rsvpRows = Array.from({ length: 1001 }, (_, i) => ({
      eventId: i + 1,
    }));
    await deleteCfopAccount(42);
    expect(state.updates).toHaveLength(3);
    expect(state.log).toEqual([
      "account:update",
      "rsvp:update",
      "update",
      "update",
      "update",
      "account:delete",
    ]);
  });
  it("propagates counter update failure before attempting deletion", async () => {
    state.rejectUpdate = true;
    await expect(deleteCfopAccount(42)).rejects.toThrow(
      "fixture counter failure"
    );
    expect(state.log).toEqual(["account:update", "rsvp:update", "update"]);
  });
  it("retries a wrapped statement deadlock from fresh locks, bounded to three attempts", async () => {
    state.deadlockFailures = 1;
    await deleteCfopAccount(42);
    expect(state.log).toEqual([
      "account:update",
      "rsvp:update",
      "update",
      "account:update",
      "rsvp:update",
      "update",
      "account:delete",
    ]);
    state.log = [];
    state.deadlockFailures = 4;
    await expect(deleteCfopAccount(42)).rejects.toThrow("wrapped deadlock");
    expect(state.log.filter(item => item === "account:update")).toHaveLength(3);
    expect(state.log).not.toContain("account:delete");
  });
  it("does not retry uncertain commit or failed rollback", async () => {
    state.rejectCommit = true;
    await expect(deleteCfopAccount(42)).rejects.toThrow(
      "fixture uncertain commit"
    );
    expect(state.log).toEqual([
      "account:update",
      "rsvp:update",
      "update",
      "account:delete",
    ]);
    state.log = [];
    state.rejectCommit = false;
    state.deadlockFailures = 1;
    state.rejectRollback = true;
    await expect(deleteCfopAccount(42)).rejects.toThrow(
      "fixture rollback failure"
    );
    expect(state.log).toEqual(["account:update", "rsvp:update", "update"]);
  });
  it("does not adjust absent or empty RSVP fixtures", async () => {
    state.present = false;
    await deleteCfopAccount(42);
    expect(state.updates).toEqual([]);
    expect(state.log).toEqual(["account:update"]);
    state.present = true;
    state.rsvpRows = [];
    state.log = [];
    await deleteCfopAccount(42);
    expect(state.updates).toEqual([]);
    expect(state.log).toEqual([
      "account:update",
      "rsvp:update",
      "account:delete",
    ]);
  });
});
