import { describe, expect, it } from "vitest";
import {
  DEFAULT_COMMUNITY_LAYOUT,
  moveRailWidget,
  normalizeCommunityLayout,
  railWidgets,
  updateRailWidget,
} from "./communityLayout";

describe("communityLayout", () => {
  it("falls back to the default layout for missing or broken data", () => {
    expect(normalizeCommunityLayout(null)).toEqual(DEFAULT_COMMUNITY_LAYOUT);
    expect(normalizeCommunityLayout("x")).toEqual(DEFAULT_COMMUNITY_LAYOUT);
  });

  it("keeps saved order and sides, drops unknown widgets and adds missing ones", () => {
    const layout = normalizeCommunityLayout({
      columns: "one",
      width: "wide",
      widgets: [{ id: "tags", side: "left", on: false }, { id: "nope", side: "left" }, { id: "tags", side: "right" }, { id: "me", side: "right" }],
    });
    expect(layout.columns).toBe("one");
    expect(layout.width).toBe("wide");
    expect(layout.widgets.map(item => item.id)).toEqual(["tags", "me", "groups", "top"]);
    expect(layout.widgets[0]).toEqual({ id: "tags", side: "left", on: false });
    expect(layout.widgets[1]).toEqual({ id: "me", side: "right", on: true });
  });

  it("lists the visible widgets of one side in order", () => {
    expect(railWidgets(DEFAULT_COMMUNITY_LAYOUT, "left")).toEqual(["me", "groups"]);
    expect(railWidgets(DEFAULT_COMMUNITY_LAYOUT, "right")).toEqual(["top", "tags"]);
    expect(railWidgets(DEFAULT_COMMUNITY_LAYOUT, "right", ["top"])).toEqual(["tags"]);
    expect(railWidgets({ ...DEFAULT_COMMUNITY_LAYOUT, columns: "one" }, "left")).toEqual([]);
    const off = updateRailWidget(DEFAULT_COMMUNITY_LAYOUT, "groups", { on: false });
    expect(railWidgets(off, "left")).toEqual(["me"]);
    const moved = updateRailWidget(DEFAULT_COMMUNITY_LAYOUT, "tags", { side: "left" });
    expect(railWidgets(moved, "left")).toEqual(["me", "groups", "tags"]);
  });

  it("moves a widget up or down and ignores moves past the ends", () => {
    expect(moveRailWidget(DEFAULT_COMMUNITY_LAYOUT, "top", -1).widgets.map(item => item.id)).toEqual(["me", "top", "groups", "tags"]);
    expect(moveRailWidget(DEFAULT_COMMUNITY_LAYOUT, "me", -1)).toBe(DEFAULT_COMMUNITY_LAYOUT);
    expect(moveRailWidget(DEFAULT_COMMUNITY_LAYOUT, "tags", 1)).toBe(DEFAULT_COMMUNITY_LAYOUT);
  });
});
