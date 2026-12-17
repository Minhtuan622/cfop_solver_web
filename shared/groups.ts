/** Nhóm và câu lạc bộ trên trang Cộng đồng. */
export const GROUP_NAME_MIN = 2;
export const GROUP_NAME_MAX = 60;
export const GROUP_DESCRIPTION_MAX = 300;
/** Mỗi người làm chủ tối đa chừng này nhóm. */
export const GROUP_OWNED_LIMIT = 5;
/** Mỗi người ở tối đa chừng này nhóm (kể cả nhóm mình làm chủ). */
export const GROUP_JOINED_LIMIT = 50;
/** Số bạn mời được vào nhóm trong một lần. */
export const GROUP_INVITES_PER_CALL = 20;

export const GROUP_ROLES = ["owner", "admin", "member"] as const;
export type GroupRole = (typeof GROUP_ROLES)[number];

export const GROUP_JOIN_POLICIES = ["open", "invite"] as const;
export type GroupJoinPolicy = (typeof GROUP_JOIN_POLICIES)[number];

export function isGroupRole(value: unknown): value is GroupRole {
  return (GROUP_ROLES as readonly unknown[]).includes(value);
}

export function asGroupRole(value: unknown): GroupRole {
  return isGroupRole(value) ? value : "member";
}

export function asJoinPolicy(value: unknown): GroupJoinPolicy {
  return value === "invite" ? "invite" : "open";
}

/** Chủ nhóm và quản trị viên sửa thông tin, mời người, xoá bài và mời thành viên ra khỏi nhóm. */
export function canManageGroup(role: GroupRole | null | undefined) {
  return role === "owner" || role === "admin";
}

/**
 * Ai được mời người khác ra khỏi nhóm: chủ nhóm mời được mọi người trừ mình;
 * quản trị viên chỉ mời được thành viên thường.
 */
export function canRemoveGroupMember(actor: GroupRole | null | undefined, target: GroupRole) {
  if (actor === "owner") return target !== "owner";
  if (actor === "admin") return target === "member";
  return false;
}

/** Nhóm mở thì thành viên nào cũng mời bạn vào được; nhóm cần lời mời thì chỉ chủ nhóm và quản trị viên. */
export function canInviteToGroup(role: GroupRole | null | undefined, policy: GroupJoinPolicy) {
  if (!role) return false;
  return policy === "open" || canManageGroup(role);
}
