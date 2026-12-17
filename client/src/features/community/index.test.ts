import { describe, expect, it } from "vitest";
import * as community from "./index";

describe("community feature public boundary", () => {
  it("exports the people list pieces through the barrel", () => {
    expect(community.communityProfileHref(42)).toBe("/community/u/42");
    expect(community.communityGroupHref(7)).toBe("/community/g/7");
    expect(community.REPORT_REASONS).toEqual(["spam", "harassment", "inappropriate", "impersonation", "other"]);
    for (const name of ["FeedComposer", "FeedList", "FeedPost", "FriendsLeaderboard", "FriendsPanel", "GroupAvatar", "GroupFormDialog", "GroupInviteDialog", "GroupInvites", "GroupLeaderboard", "GroupMembers", "GroupRow", "GroupsPanel", "InviteFriendsDialog", "RoomInvites", "PersonAvatar", "PersonRow", "RelationshipActions", "ReportDialog", "useSocialActions"] as const) {
      expect(typeof community[name]).toBe("function");
    }
  });
});
