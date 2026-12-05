import { z } from "zod";
import { readStoredValue, removeStoredValue, writeStoredValue } from "@/lib/browserStorage";
import { manualSessionSchema, type ManualSession } from "./manualSession";

const KEY = "cfop-video-draft-v1";

const draftSchema = z.object({
  version: z.literal(1),
  videoName: z.string().max(300).optional(),
  session: manualSessionSchema,
});

export type VideoDraft = { videoName?: string; session: ManualSession };

/** Bản nháp đang dựng, chỉ chứa scramble, move và mốc; video không được lưu nên mở lại file để làm tiếp. */
export function readVideoDraft(): VideoDraft | null {
  const raw = readStoredValue(KEY);
  if (!raw) return null;
  try {
    const parsed = draftSchema.parse(JSON.parse(raw));
    return { videoName: parsed.videoName, session: parsed.session };
  } catch {
    return null;
  }
}

export function writeVideoDraft(draft: VideoDraft): void {
  writeStoredValue(KEY, JSON.stringify({ version: 1, ...draft }));
}

export function clearVideoDraft(): void {
  removeStoredValue(KEY);
}

export function isEmptyDraft({ session }: VideoDraft): boolean {
  return !session.scramble.trim() && !session.moves.length && session.startMs === null && session.endMs === null;
}
