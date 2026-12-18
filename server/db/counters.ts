import { inArray, sql } from "drizzle-orm";
import {
  cfopAccounts,
  cfopFeedComments,
  cfopFeedLikes,
  cfopFeedPollOptions,
  cfopFeedPollVotes,
  cfopFeedPosts,
  cfopGroupMembers,
  cfopGroups,
} from "../../drizzle/schema";
import { requireDb } from "./core";

/**
 * Số đếm lưu sẵn trên bài, lựa chọn bình chọn và nhóm để trang đọc không phải đếm lại bảng con.
 * Mỗi lần đếm lại lấy thẳng từ bảng con nên số luôn tự đúng lại, kể cả khi trước đó lệch.
 * Ghi hiếm hơn đọc rất nhiều nên đếm lại theo index mỗi lần ghi vẫn rẻ.
 */
const CHUNK = 500;

function chunks(ids: Iterable<number>) {
  const unique = [...new Set(ids)];
  const out: number[][] = [];
  for (let i = 0; i < unique.length; i += CHUNK) out.push(unique.slice(i, i + CHUNK));
  return out;
}

/** Bình luận chưa ẩn của tài khoản chưa bị khoá. */
export async function recountPostComments(postIds: Iterable<number>) {
  const groups = chunks(postIds);
  if (!groups.length) return;
  const db = await requireDb();
  for (const ids of groups) {
    await db.update(cfopFeedPosts).set({
      commentCount: sql`(select count(*) from ${cfopFeedComments} inner join ${cfopAccounts} on ${cfopAccounts.id} = ${cfopFeedComments.accountId} where ${cfopFeedComments.postId} = ${cfopFeedPosts.id} and ${cfopFeedComments.hiddenAt} is null and ${cfopAccounts.lockedAt} is null)`,
    }).where(inArray(cfopFeedPosts.id, ids));
  }
}

export async function recountPostReactions(postIds: Iterable<number>) {
  const groups = chunks(postIds);
  if (!groups.length) return;
  const db = await requireDb();
  const count = (reaction: string) =>
    sql`(select count(*) from ${cfopFeedLikes} where ${cfopFeedLikes.postId} = ${cfopFeedPosts.id} and ${cfopFeedLikes.reaction} = ${reaction})`;
  for (const ids of groups) {
    await db.update(cfopFeedPosts).set({ likeCount: count("like"), hahaCount: count("haha"), wowCount: count("wow") })
      .where(inArray(cfopFeedPosts.id, ids));
  }
}

export async function recountPollVotes(optionIds: Iterable<number>) {
  const groups = chunks(optionIds);
  if (!groups.length) return;
  const db = await requireDb();
  for (const ids of groups) {
    await db.update(cfopFeedPollOptions).set({
      voteCount: sql`(select count(*) from ${cfopFeedPollVotes} where ${cfopFeedPollVotes.optionId} = ${cfopFeedPollOptions.id})`,
    }).where(inArray(cfopFeedPollOptions.id, ids));
  }
}

export async function recountGroupMembers(groupIds: Iterable<number>) {
  const groups = chunks(groupIds);
  if (!groups.length) return;
  const db = await requireDb();
  for (const ids of groups) {
    await db.update(cfopGroups).set({
      memberCount: sql`(select count(*) from ${cfopGroupMembers} where ${cfopGroupMembers.groupId} = ${cfopGroups.id})`,
    }).where(inArray(cfopGroups.id, ids));
  }
}

/** Những số đếm một tài khoản góp vào, để đếm lại khi tài khoản bị xoá, khoá hay mở khoá. */
export async function countersTouchedBy(accountId: number) {
  const db = await requireDb();
  const [comments, likes, votes, groups] = await Promise.all([
    db.selectDistinct({ id: cfopFeedComments.postId }).from(cfopFeedComments).where(sql`${cfopFeedComments.accountId} = ${accountId}`),
    db.select({ id: cfopFeedLikes.postId }).from(cfopFeedLikes).where(sql`${cfopFeedLikes.accountId} = ${accountId}`),
    db.select({ id: cfopFeedPollVotes.optionId }).from(cfopFeedPollVotes).where(sql`${cfopFeedPollVotes.accountId} = ${accountId}`),
    db.select({ id: cfopGroupMembers.groupId }).from(cfopGroupMembers).where(sql`${cfopGroupMembers.accountId} = ${accountId}`),
  ]);
  return {
    commentPosts: comments.map(row => row.id),
    likedPosts: likes.map(row => row.id),
    pollOptions: votes.map(row => row.id),
    groups: groups.map(row => row.id),
  };
}

export type TouchedCounters = Awaited<ReturnType<typeof countersTouchedBy>>;

export async function recountTouched(touched: TouchedCounters) {
  await recountPostComments(touched.commentPosts);
  await recountPostReactions(touched.likedPosts);
  await recountPollVotes(touched.pollOptions);
  await recountGroupMembers(touched.groups);
}
