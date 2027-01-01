import { cfopAccounts, cfopCompetitionGuests, cfopCompetitionMembers, cfopCompetitionMessages, cfopCompetitionResults, cfopCompetitionRooms, cfopCompetitionRounds } from "../../drizzle/schema";
import { effectiveAvatarUrl } from "./accountSelectors";
import { sql } from "drizzle-orm";

// Phòng thi: tài khoản mang số dương, khách mang số âm; tên và ảnh lấy từ bảng tương ứng.
const participantId = (table: typeof cfopCompetitionMembers | typeof cfopCompetitionResults | typeof cfopCompetitionMessages) =>
  sql<number>`coalesce(${table.accountId}, -${table.guestId})`.mapWith(Number);
const participantName = sql<string>`coalesce(${cfopAccounts.displayName}, ${cfopCompetitionGuests.nickname})`;
const participantAvatar = sql<string>`coalesce(${effectiveAvatarUrl}, '')`;
const participantIsGuest = (table: typeof cfopCompetitionMembers | typeof cfopCompetitionResults | typeof cfopCompetitionMessages) =>
  sql<boolean>`${table.guestId} is not null`.mapWith(Boolean);

export const competitionRoomMembershipSelect = {
  room: cfopCompetitionRooms,
  joinedAt: cfopCompetitionMembers.joinedAt,
};

export const competitionMemberSelect = {
  accountId: participantId(cfopCompetitionMembers),
  isGuest: participantIsGuest(cfopCompetitionMembers),
  displayName: participantName,
  avatarUrl: participantAvatar,
  role: cfopCompetitionMembers.role,
  joinedAt: cfopCompetitionMembers.joinedAt,
  lastSeen: cfopCompetitionMembers.lastSeen,
};

export const competitionMessageSelect = {
  id: cfopCompetitionMessages.id,
  accountId: participantId(cfopCompetitionMessages),
  isGuest: participantIsGuest(cfopCompetitionMessages),
  content: cfopCompetitionMessages.content,
  createdAt: cfopCompetitionMessages.createdAt,
  displayName: participantName,
  avatarUrl: participantAvatar,
};

export const competitionResultSelect = {
  roundSequence: cfopCompetitionRounds.sequence,
  roundId: cfopCompetitionRounds.id,
  accountId: participantId(cfopCompetitionResults),
  isGuest: participantIsGuest(cfopCompetitionResults),
  displayName: participantName,
  avatarUrl: participantAvatar,
  elapsedMs: cfopCompetitionResults.elapsedMs,
  inspectionMs: cfopCompetitionResults.inspectionMs,
  penalty: cfopCompetitionResults.penalty,
  multiBlindAttempted: cfopCompetitionResults.multiBlindAttempted,
  multiBlindSolved: cfopCompetitionResults.multiBlindSolved,
  multiBlindScore: cfopCompetitionResults.multiBlindScore,
  integrityFlags: cfopCompetitionResults.flags,
  submittedAt: cfopCompetitionResults.submittedAt,
};

export const finishedCompetitionResultSelect = {
  roomId: cfopCompetitionRooms.id,
  roomFormat: cfopCompetitionRooms.format,
  roomEventId: cfopCompetitionRooms.eventId,
  // Truy vấn dùng bộ này đã loại khách (`accountId` khác null).
  accountId: sql<number>`${cfopCompetitionResults.accountId}`.mapWith(Number),
  displayName: cfopAccounts.displayName,
  avatarUrl: effectiveAvatarUrl,
  elapsedMs: cfopCompetitionResults.elapsedMs,
  penalty: cfopCompetitionResults.penalty,
  multiBlindAttempted: cfopCompetitionResults.multiBlindAttempted,
  multiBlindSolved: cfopCompetitionResults.multiBlindSolved,
  multiBlindScore: cfopCompetitionResults.multiBlindScore,
  roundSequence: cfopCompetitionRounds.sequence,
};
