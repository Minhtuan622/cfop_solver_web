import { OLL_CASES, PLL_CASES } from "./cfopCatalogData";
const topics = [...OLL_CASES, ...PLL_CASES].map(({ id, family }) => ({
  id, family, tag: `cfop_333_${id.toLowerCase().replace("-", "_")}`,
}));
export const caseDiscussionTopic = (item: { family: string; id: string }) => topics.find(topic => topic.id === item.id && topic.family === item.family);
export const caseDiscussionByTag = (tag: string) => topics.find(topic => topic.tag === tag);
export function caseDiscussionHref(item: { family: string; id: string }) {
  const topic = caseDiscussionTopic(item);
  return topic ? `/community/tag/${topic.tag}` : undefined;
}
