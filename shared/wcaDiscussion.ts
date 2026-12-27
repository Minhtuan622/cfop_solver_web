import { FEED_TAG_MAX } from "./feed";

const PREFIX = "wca_c_";
const ID = /^[A-Za-z0-9]{3,40}$/;
export function wcaDiscussionTag(id: string): string | undefined {
  if (!ID.test(id) || id.length < 3 || id.length > 40 || /[^A-Za-z0-9]/.test(id)) return undefined;
  const tag = PREFIX + id.replace(/[A-Z]/g, c => "_" + c.toLowerCase());
  return tag.length <= FEED_TAG_MAX ? tag : undefined;
}
export function wcaDiscussionId(tag: string): string | undefined {
  if (!tag.startsWith(PREFIX) || tag.length > FEED_TAG_MAX) return undefined;
  const body = tag.slice(PREFIX.length);
  if (!/^(?:[a-z0-9]|_[a-z])+$/.test(body)) return undefined;
  const id = body.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
  return wcaDiscussionTag(id) === tag ? id : undefined;
}
export function wcaDiscussionHref(id: string): string | undefined {
  const tag = wcaDiscussionTag(id);
  return tag ? `/community/tag/${tag}` : undefined;
}
