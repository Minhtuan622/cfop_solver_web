import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({
  claimDueGroupEvents: vi.fn(),
  findGroup: vi.fn(),
  groupEventRsvpIdsAfter: vi.fn(),
  groupMemberIdsAfter: vi.fn(),
}));
vi.mock("./services/notifications", () => ({ deliverPaged: vi.fn() }));

import * as db from "./db";
import { deliverPaged } from "./services/notifications";
import { GROUP_EVENT_REMIND_AHEAD_MS, runGroupEventReminderSweep } from "./services/groupEvents";

const mocked = vi.mocked(db);

beforeEach(() => {
  vi.clearAllMocks();
  mocked.findGroup.mockResolvedValue({ id: 10, name: "CLB Sài Gòn" } as never);
});

describe("training session reminders", () => {
  it("claims sessions starting within the hour and reminds everyone going", async () => {
    const now = new Date(Date.UTC(2026, 11, 19, 11));
    mocked.claimDueGroupEvents.mockResolvedValue([
      { id: 40, groupId: 10, creatorId: 3, title: "Tập OH", place: "Quận 3", startsAt: new Date(now.getTime() + 30 * 60_000) },
    ]);
    await expect(runGroupEventReminderSweep(now)).resolves.toBe(1);
    expect(mocked.claimDueGroupEvents).toHaveBeenCalledWith(now, GROUP_EVENT_REMIND_AHEAD_MS, 100);
    expect(deliverPaged).toHaveBeenCalledWith(
      { kind: "event_reminder", actorId: 3, refId: 40, snippet: "Tập OH · Quận 3", ref: { groupId: 10, groupName: "CLB Sài Gòn" } },
      expect.any(Function),
    );
    const page = vi.mocked(deliverPaged).mock.calls[0]![1];
    mocked.groupEventRsvpIdsAfter.mockResolvedValue([3, 7]);
    await expect(page(0, 500)).resolves.toEqual([3, 7]);
    expect(mocked.groupEventRsvpIdsAfter).toHaveBeenCalledWith(40, 0, 500);
  });

  it("does nothing when no session is due", async () => {
    mocked.claimDueGroupEvents.mockResolvedValue([]);
    await expect(runGroupEventReminderSweep()).resolves.toBe(0);
    expect(deliverPaged).not.toHaveBeenCalled();
  });
});
