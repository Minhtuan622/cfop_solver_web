import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({
  listImagesInDatabase: vi.fn(),
  markImageInR2: vi.fn(),
  existingImageTokens: vi.fn(),
  optimizeImageTables: vi.fn(),
}));
vi.mock("./services/imageStore", () => ({
  storeImage: vi.fn(),
  isR2Stored: (value: string) => value.startsWith("r2:"),
  listStoredImages: vi.fn(),
  deleteStoredImage: vi.fn(),
  readR2Config: vi.fn(() => null),
}));

import * as db from "./db";
import * as store from "./services/imageStore";
import { ORPHAN_GRACE_MS, migrateImagesToR2, sweepOrphanImages } from "./services/imageStoreJobs";

const CONFIG = { accountId: "a".repeat(32), bucket: "cfop-images", accessKeyId: "k", secretAccessKey: "s" };
const list = vi.mocked(db.listImagesInDatabase);
const mark = vi.mocked(db.markImageInR2);
const existing = vi.mocked(db.existingImageTokens);
const put = vi.mocked(store.storeImage);
const listR2 = vi.mocked(store.listStoredImages);
const remove = vi.mocked(store.deleteStoredImage);

beforeEach(() => vi.clearAllMocks());

describe("dời ảnh cũ sang R2", () => {
  it("dời từng lượt theo id và ghi dấu R2", async () => {
    list.mockImplementation(async (kind, afterId) =>
      kind === "feed" && afterId === 0 ? [{ id: 1, token: "t1", image: "data:1" }, { id: 4, token: "t4", image: "data:4" }] : []);
    put.mockResolvedValue("r2:image/png");
    expect(await migrateImagesToR2(CONFIG, 0)).toBe(2);
    expect(mark).toHaveBeenCalledWith("feed", 1, "t1", "r2:image/png");
    expect(mark).toHaveBeenCalledWith("feed", 4, "t4", "r2:image/png");
    expect(list).toHaveBeenCalledWith("feed", 4, 10);
    expect(list).toHaveBeenCalledWith("chat", 0, 10);
  });

  it("R2 lỗi cả lượt thì dừng, ảnh vẫn ở MySQL", async () => {
    list.mockResolvedValue([{ id: 1, token: "t1", image: "data:1" }]);
    put.mockResolvedValue("data:1");
    expect(await migrateImagesToR2(CONFIG, 0)).toBe(0);
    expect(mark).not.toHaveBeenCalled();
    expect(list).toHaveBeenCalledTimes(1);
  });
});

describe("dọn ảnh không còn dùng trên R2", () => {
  it("chỉ xoá ảnh cũ không còn dòng nào trong MySQL", async () => {
    const now = Date.parse("2026-12-18T00:00:00Z");
    const old = now - ORPHAN_GRACE_MS - 1;
    listR2.mockImplementation(async prefix => prefix === "feed/"
      ? { objects: [{ key: "feed/alive", lastModified: old }, { key: "feed/gone", lastModified: old }, { key: "feed/fresh", lastModified: now }], next: null }
      : { objects: [], next: null });
    existing.mockResolvedValue(new Set(["alive"]));
    remove.mockResolvedValue(true);
    expect(await sweepOrphanImages(CONFIG, now)).toBe(1);
    expect(existing).toHaveBeenCalledWith("feed", ["alive", "gone"]);
    expect(remove).toHaveBeenCalledWith("feed", "gone", CONFIG);
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
