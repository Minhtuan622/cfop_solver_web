import { describe, expect, it, vi } from "vitest";

const inserted: unknown[] = [];
let selects: unknown[][] = [];

vi.mock("./core", () => ({
  requireDb: async () => ({
    select: () => ({
      from: () => ({
        where: () => {
          const rows = selects.shift() ?? [];
          return Object.assign(Promise.resolve(rows), { limit: async () => rows });
        },
      }),
    }),
    insert: () => ({ values: async (values: unknown) => void inserted.push(values) }),
  }),
}));

import { createCompetitionRematch } from "./competition";

describe("phòng đấu lại", () => {
  it("mang theo người trong phòng cũ, trừ người đã bị loại", async () => {
    const source = { id: 1, name: "Phòng thử", hostAccountId: 1, maxPlayers: 8, format: "ao5", eventId: "333", multiBlindCubes: 2 };
    selects = [
      [source],
      [
        { accountId: 1, role: "player", removedAt: null },
        { accountId: 2, role: "moderator", removedAt: null },
        { accountId: 3, role: "spectator", removedAt: new Date() },
      ],
      [{ ...source, id: 2, code: "NEW123" }],
    ];
    await createCompetitionRematch(1, "NEW123");
    expect(inserted[1]).toEqual([
      { roomId: 2, accountId: 1, role: "player" },
      { roomId: 2, accountId: 2, role: "moderator" },
    ]);
  });
});
