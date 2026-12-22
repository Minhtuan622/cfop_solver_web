import { useMutation } from "@tanstack/react-query";
import { FEED_RECORD_EVENTS, FEED_RECORD_KEYS, FEED_RECORD_MIN_HISTORY, FEED_RECORD_MIN_MS, type FeedRecordKey } from "@shared/feed";
import type { TimerEventId } from "@shared/timerEvents";
import { useTRPC } from "@/lib/trpc";

type RecordLike = { key: string; value: number };
export type ShareableRecord = { record: FeedRecordKey; eventId: (typeof FEED_RECORD_EVENTS)[number]; valueMs: number };

/**
 * Kỷ lục nào đủ điều kiện tự đăng: nội dung tính bằng thời gian, đã có đủ lịch sử trước đó
 * (PB của mấy lần giải đầu không có ý nghĩa) và không phải lượt luyện tập đặc biệt.
 */
export function shareableRecords(
  eventId: TimerEventId,
  previousCount: number,
  records: readonly RecordLike[],
  practice = false,
): ShareableRecord[] {
  if (practice || previousCount < FEED_RECORD_MIN_HISTORY) return [];
  if (!(FEED_RECORD_EVENTS as readonly string[]).includes(eventId)) return [];
  return records
    .filter(item => (FEED_RECORD_KEYS as readonly string[]).includes(item.key) && Number.isFinite(item.value) && Math.round(item.value) >= FEED_RECORD_MIN_MS)
    .map(item => ({ record: item.key as FeedRecordKey, eventId: eventId as ShareableRecord["eventId"], valueMs: Math.round(item.value) }));
}

/** Gửi PB mới lên bảng tin khi đã đăng nhập; máy chủ tự bỏ qua nếu người dùng tắt tự đăng. Lỗi thì im lặng. */
export function useShareRecords(signedIn: boolean) {
  const trpc = useTRPC();
  const share = useMutation(trpc.feed.shareRecord.mutationOptions({ onError: () => undefined }));
  return (eventId: TimerEventId, previousCount: number, records: readonly RecordLike[], practice = false) => {
    if (!signedIn) return;
    for (const record of shareableRecords(eventId, previousCount, records, practice)) share.mutate(record);
  };
}
