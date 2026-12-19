import { describe, expect, it } from "vitest";
import { extractFeedTags, isFeedTag, normalizeFeedTag, splitFeedText } from "../shared/feed";

describe("hashtags", () => {
  it("finds distinct tags, lowercased, and skips ones glued to a word or inside a link", () => {
    expect(extractFeedTags("Sub 9 rồi #3x3OH #CFOP #cfop a#bad #x #Sài_Gòn https://a.com/#hash")).toEqual(["3x3oh", "cfop", "sài_gòn"]);
  });

  it("keeps Vietnamese written either way as the same tag", () => {
    expect(normalizeFeedTag("#Sài".normalize("NFD"))).toBe(normalizeFeedTag("sài"));
    expect(extractFeedTags("#Gò_Vấp".normalize("NFD"))).toEqual(["gò_vấp"]);
  });

  it("splits text into words, tags and links", () => {
    expect(splitFeedText("Xem #3x3OH ở https://wca.org/x. ok")).toEqual([
      { text: "Xem " },
      { tag: "3x3oh", text: "#3x3OH" },
      { text: " ở " },
      { url: "https://wca.org/x", text: "https://wca.org/x" },
      { text: ". ok" },
    ]);
    expect(isFeedTag("3x3oh")).toBe(true);
    expect(isFeedTag("a")).toBe(false);
    expect(isFeedTag("có dấu cách")).toBe(false);
  });

  it("stops at ten tags", () => {
    expect(extractFeedTags(Array.from({ length: 12 }, (_, i) => `#tag${i}`).join(" "))).toHaveLength(10);
  });
});
