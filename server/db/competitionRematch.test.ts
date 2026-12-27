import { describe, expect, it, vi } from "vitest";

const inserted: unknown[] = [];
let selects: unknown[][] = [];

vi.mock("./core", () => {
  const tx = {
    select: () => ({
      from: () => {
        const where = () => {
          const rows = selects.shift() ?? [];
          return Object.assign(Promise.resolve(rows), { limit: async () => rows, for: async () => rows });
        };
        return { where, innerJoin: () => ({ where }) };
      },
    }),
    insert: () => ({ values: async (values: unknown) => void inserted.push(values) }),
  };
  return { requireDb: async () => ({ ...tx, transaction: async (work: (t: typeof tx) => unknown) => work(tx) }) };
});

import { createCompetitionRematch } from "./competition";

describe("phòng đấu lại", () => {
  it("mang theo người trong phòng cũ, trừ người đã bị loại", async () => {
    const source = { id: 1, name: "Phòng thử", hostAccountId: 1, maxPlayers: 8, format: "ao5", eventId: "333", multiBlindCubes: 2 };
    inserted.length = 0;
    selects = [
      [{ id: 1 }], // shared guard
      [source],
      [
        { accountId: 1, role: "player", removedAt: null },
        { accountId: 2, role: "moderator", removedAt: null },
        { accountId: 3, role: "spectator", removedAt: new Date() },
      ],
      [], // no active ranked ticket for copied players
      [{ ...source, id: 2, code: "NEW123" }],
    ];
    await createCompetitionRematch(1, "NEW123");
    expect(inserted[1]).toEqual([
      { roomId: 2, accountId: 1, role: "player" },
      { roomId: 2, accountId: 2, role: "moderator" },
    ]);
  });
});
