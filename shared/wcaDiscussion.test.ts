import { describe, expect, it } from "vitest";
import { extractFeedTags, isFeedTag } from "./feed";
import { wcaDiscussionHref, wcaDiscussionId, wcaDiscussionTag } from "./wcaDiscussion";
describe("WCA community topic identity", () => {
  it.each(["Hanoi2027", "hanoi2027", "ABC", "abc", "aBc", "123", "a".repeat(34)])("round trips %s", id => {
    const tag = wcaDiscussionTag(id)!;
    expect(isFeedTag(tag)).toBe(true);
    expect(extractFeedTags(`#${tag} question`)).toEqual([tag]);
    expect(wcaDiscussionId(tag)).toBe(id);
    expect(wcaDiscussionHref(id)).toBe(`/community/tag/${tag}`);
  });
  it("distinguishes all case patterns", () => {
    const ids = ["ABC","ABc","AbC","Abc","aBC","aBc","abC","abc"];
    expect(new Set(ids.map(wcaDiscussionTag)).size).toBe(ids.length);
  });
  it.each(["ab","a-b","é123"," abc","abc\n","a".repeat(35),"A".repeat(18),"a".repeat(41)])("rejects unsupported ID %j", id => expect(wcaDiscussionTag(id)).toBeUndefined());
  it.each(["wca_c_abc_","wca_c__1abc","wca_c__ABC","wca_c_a__bc","wca_c_ébc","wca_c_ab","wca_c_abc\n","cfop_333_oll_26"])("rejects tag alias %j", tag => expect(wcaDiscussionId(tag)).toBeUndefined());
});
