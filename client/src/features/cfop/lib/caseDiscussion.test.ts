import { expect, it } from "vitest";
import { extractFeedTags, isFeedTag } from "@shared/feed";
import { OLL_CASES, PLL_CASES } from "./cfopCatalogData";
import { caseDiscussionByTag, caseDiscussionHref, caseDiscussionTopic } from "./caseDiscussion";
it("maps the 78 actual OLL/PLL cases uniquely to valid exact tags", () => {
  const topics = [...OLL_CASES, ...PLL_CASES].map(item => {
    const topic = caseDiscussionTopic(item)!;
    expect(isFeedTag(topic.tag)).toBe(true);
    expect(caseDiscussionByTag(topic.tag)).toEqual(topic);
    expect(extractFeedTags(`#${topic.tag} Recognition tip`)).toEqual([topic.tag]);
    return topic.tag;
  });
  expect(new Set(topics).size).toBe(78);
  expect(caseDiscussionHref({ family: "oll", id: "OLL-58" })).toBeUndefined();
  expect(caseDiscussionHref({ family: "oh-oll", id: "OLL-26" })).toBeUndefined();
  expect(caseDiscussionByTag("cfop_333_oll_26_extra")).toBeUndefined();
});
