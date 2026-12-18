// Việc nền của kho ảnh R2: dời ảnh cũ từ MySQL sang R2, và dọn ảnh trên R2 không còn ai dùng
// (bài đã xoá, tin đã thu hồi, tài khoản đã xoá, hay tải lên rồi mà lưu bài thất bại).

import { existingImageTokens, listImagesInDatabase, markImageInR2, optimizeImageTables } from "../db";
import { deleteStoredImage, isR2Stored, listStoredImages, readR2Config, storeImage, type ImageKind, type R2Config } from "./imageStore";

const KINDS: readonly ImageKind[] = ["feed", "chat"];
const MIGRATE_BATCH = 10;
const MIGRATE_PAUSE_MS = 250;
/** Ảnh mới tải lên chưa kịp có dòng trong MySQL; chỉ dọn ảnh cũ hơn mốc này. */
export const ORPHAN_GRACE_MS = 24 * 60 * 60 * 1000;
const SWEEP_EVERY_MS = 24 * 60 * 60 * 1000;
const SWEEP_MAX_PAGES = 20;

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Dời hết ảnh còn trong MySQL sang R2; trả số ảnh đã dời. Ảnh lỗi giữ nguyên trong MySQL. */
export async function migrateImagesToR2(config: R2Config, pause = MIGRATE_PAUSE_MS) {
  let moved = 0;
  for (const kind of KINDS) {
    let afterId = 0;
    for (;;) {
      const rows = await listImagesInDatabase(kind, afterId, MIGRATE_BATCH);
      if (!rows.length) break;
      let ok = 0;
      for (const row of rows) {
        const stored = await storeImage(kind, row.token, row.image, config);
        if (!isR2Stored(stored)) continue;
        await markImageInR2(kind, row.id, row.token, stored);
        ok++;
      }
      moved += ok;
      // Cả lượt đều lỗi thì R2 đang trục trặc: dừng, lần khởi động sau làm tiếp.
      if (!ok) return moved;
      afterId = rows[rows.length - 1].id;
      if (pause) await sleep(pause);
    }
  }
  return moved;
}

/** Xoá trên R2 những ảnh không còn dòng nào trong MySQL; trả số ảnh đã xoá. */
export async function sweepOrphanImages(config: R2Config, now = Date.now()) {
  let removed = 0;
  for (const kind of KINDS) {
    let token: string | null = null;
    for (let page = 0; page < SWEEP_MAX_PAGES; page++) {
      const listed: Awaited<ReturnType<typeof listStoredImages>> = await listStoredImages(`${kind}/`, token, config);
      const old = listed.objects.filter(object => object.lastModified && now - object.lastModified > ORPHAN_GRACE_MS);
      const tokens = old.map(object => object.key.slice(kind.length + 1)).filter(Boolean);
      const alive = await existingImageTokens(kind, tokens);
      for (const orphan of tokens.filter(value => !alive.has(value))) {
        if (await deleteStoredImage(kind, orphan, config)) removed++;
      }
      token = listed.next;
      if (!token) break;
    }
  }
  return removed;
}

let started = false;

/** Bật việc nền khi R2 đã cấu hình. Trả false khi chưa có R2. */
export function startImageStoreJobs() {
  const config = readR2Config();
  if (!config || started) return false;
  started = true;
  void (async () => {
    try {
      const moved = await migrateImagesToR2(config);
      if (moved) {
        console.log(`[ImageStore] Moved ${moved} images from MySQL to R2.`);
        await optimizeImageTables().catch(error => console.warn("[ImageStore] OPTIMIZE TABLE failed:", error));
      }
    } catch (error) {
      console.warn("[ImageStore] Migration stopped:", error);
    }
  })();
  const sweep = () => sweepOrphanImages(config)
    .then(removed => { if (removed) console.log(`[ImageStore] Removed ${removed} unused images from R2.`); })
    .catch(error => console.warn("[ImageStore] Sweep failed:", error));
  setTimeout(sweep, 10 * 60 * 1000).unref();
  setInterval(sweep, SWEEP_EVERY_MS).unref();
  return true;
}
