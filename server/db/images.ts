import { and, eq, gt, inArray, notLike, sql } from "drizzle-orm";
import { cfopFeedPostImages, cfopMessageImages } from "../../drizzle/schema";
import { requireDb } from "./core";

export type ImageTableKind = "feed" | "chat";

function imageTable(kind: ImageTableKind) {
  return kind === "feed" ? cfopFeedPostImages : cfopMessageImages;
}

/** Vài ảnh còn nằm trong MySQL (chưa chuyển sang R2) có id lớn hơn afterId, cũ trước. */
export async function listImagesInDatabase(kind: ImageTableKind, afterId: number, limit: number) {
  const db = await requireDb();
  const table = imageTable(kind);
  return db.select({ id: table.id, token: table.token, image: table.image })
    .from(table)
    .where(and(gt(table.id, afterId), notLike(table.image, "r2:%")))
    .orderBy(table.id)
    .limit(limit);
}

/** Ghi dấu R2 cho ảnh, chỉ khi ảnh vẫn là bản cũ (không đè lên thay đổi xảy ra giữa chừng). */
export async function markImageInR2(kind: ImageTableKind, id: number, token: string, stored: string) {
  const db = await requireDb();
  const table = imageTable(kind);
  await db.update(table).set({ image: stored })
    .where(and(eq(table.id, id), eq(table.token, token), notLike(table.image, "r2:%")));
}

/** Những token trong danh sách vẫn còn dòng ảnh trong MySQL. */
export async function existingImageTokens(kind: ImageTableKind, tokens: readonly string[]) {
  if (!tokens.length) return new Set<string>();
  const db = await requireDb();
  const table = imageTable(kind);
  const rows = await db.select({ token: table.token }).from(table).where(inArray(table.token, [...tokens]));
  return new Set(rows.map(row => row.token));
}

/** Dựng lại hai bảng ảnh để InnoDB trả lại chỗ trống sau khi dời ảnh ra R2. */
export async function optimizeImageTables() {
  const db = await requireDb();
  await db.execute(sql`OPTIMIZE TABLE cfop_feed_post_images, cfop_message_images`);
}
