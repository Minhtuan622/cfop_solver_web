// Kho ảnh bảng tin và tin nhắn.
//
// Khi có đủ biến R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY thì byte ảnh nằm ở
// Cloudflare R2 (bucket riêng tư, chỉ server đọc), còn cột image trong MySQL chỉ giữ dấu "r2:<mime>".
// Thiếu biến, hoặc R2 lỗi lúc tải lên, thì vẫn lưu data URL vào MySQL như trước, nên bật tắt R2 không
// làm hỏng ảnh cũ. Ảnh luôn đi qua route của mình để giữ kiểm quyền (ảnh chat chỉ người trong cuộc xem).

import { AwsClient } from "aws4fetch";
import type { BackgroundImageMime } from "./backgroundImage";
import { decodeFeedImage } from "./feedImage";

export type ImageKind = "feed" | "chat";
export type StoredImage = { mime: BackgroundImageMime; bytes: Buffer };

const R2_MARKER = "r2:";
const MIMES: readonly BackgroundImageMime[] = ["image/webp", "image/jpeg", "image/png"];

export type R2Config = { accountId: string; bucket: string; accessKeyId: string; secretAccessKey: string };

export function readR2Config(env: NodeJS.ProcessEnv = process.env): R2Config | null {
  const accountId = env.R2_ACCOUNT_ID?.trim();
  const bucket = env.R2_BUCKET?.trim();
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim();
  if (!accountId || !bucket || !accessKeyId || !secretAccessKey) return null;
  if (!/^[a-f0-9]{32}$/i.test(accountId) || !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket)) return null;
  return { accountId, bucket, accessKeyId, secretAccessKey };
}

let fetcher: typeof fetch = (...args) => fetch(...args);
/** Chỉ dùng trong test: thay fetch gọi R2. */
export function setImageStoreFetchForTests(next: typeof fetch | null) {
  fetcher = next ?? ((...args) => fetch(...args));
  clearImageCache();
}

let cachedClient: { key: string; client: AwsClient } | null = null;
function r2Client(config: R2Config) {
  const key = `${config.accessKeyId}:${config.secretAccessKey}`;
  if (cachedClient?.key !== key) {
    cachedClient = { key, client: new AwsClient({ accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey, service: "s3", region: "auto" }) };
  }
  return cachedClient.client;
}

function bucketUrl(config: R2Config) {
  return `https://${config.accountId}.r2.cloudflarestorage.com/${config.bucket}`;
}

export function imageObjectKey(kind: ImageKind, token: string) {
  return `${kind}/${token}`;
}

async function r2Request(config: R2Config, url: string, init: RequestInit = {}) {
  const request = await r2Client(config).sign(url, init);
  return fetcher(request, { signal: AbortSignal.timeout(15_000) });
}

export function isR2Stored(stored: string) {
  return stored.startsWith(R2_MARKER);
}

// Bộ nhớ đệm nhỏ trong tiến trình: ảnh không đổi theo token, giữ lại đỡ phải đọc R2 mỗi lần.
const CACHE_MAX_BYTES = 48 * 1024 * 1024;
const cache = new Map<string, StoredImage>();
let cacheBytes = 0;
function cacheGet(key: string) {
  const hit = cache.get(key);
  if (hit) { cache.delete(key); cache.set(key, hit); }
  return hit ?? null;
}
function cachePut(key: string, image: StoredImage) {
  if (image.bytes.length > CACHE_MAX_BYTES / 8) return;
  const old = cache.get(key);
  if (old) { cacheBytes -= old.bytes.length; cache.delete(key); }
  cache.set(key, image);
  cacheBytes += image.bytes.length;
  for (const [oldest, value] of cache) {
    if (cacheBytes <= CACHE_MAX_BYTES) break;
    cache.delete(oldest);
    cacheBytes -= value.bytes.length;
  }
}
export function clearImageCache() {
  cache.clear();
  cacheBytes = 0;
}

/**
 * Đưa ảnh (data URL đã kiểm) lên R2 và trả giá trị để ghi vào cột image. R2 chưa cấu hình hay lỗi thì
 * trả lại chính data URL, để bài và tin nhắn vẫn gửi được.
 */
export async function storeImage(kind: ImageKind, token: string, dataUrl: string, config = readR2Config()): Promise<string> {
  if (!config) return dataUrl;
  const image = decodeFeedImage(dataUrl);
  if (!image) return dataUrl;
  try {
    const response = await r2Request(config, `${bucketUrl(config)}/${imageObjectKey(kind, token)}`, {
      method: "PUT",
      body: new Uint8Array(image.bytes),
      headers: { "Content-Type": image.mime },
    });
    if (!response.ok) {
      console.warn(`[ImageStore] R2 PUT ${response.status} for ${kind} image`);
      return dataUrl;
    }
    cachePut(imageObjectKey(kind, token), image);
    return `${R2_MARKER}${image.mime}`;
  } catch (error) {
    console.warn("[ImageStore] R2 PUT failed:", error instanceof Error ? error.message : error);
    return dataUrl;
  }
}

/** Đọc byte ảnh theo giá trị cột image: data URL thì giải ngay, dấu r2: thì lấy từ R2. */
export async function loadImage(kind: ImageKind, token: string, stored: string, config = readR2Config()): Promise<StoredImage | null> {
  if (!isR2Stored(stored)) return decodeFeedImage(stored);
  const mime = stored.slice(R2_MARKER.length) as BackgroundImageMime;
  if (!MIMES.includes(mime)) return null;
  const key = imageObjectKey(kind, token);
  const hit = cacheGet(key);
  if (hit) return hit;
  if (!config) {
    console.warn("[ImageStore] Image is in R2 but R2 is not configured");
    return null;
  }
  const response = await r2Request(config, `${bucketUrl(config)}/${key}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`R2 GET ${response.status}`);
  const image = { mime, bytes: Buffer.from(await response.arrayBuffer()) };
  cachePut(key, image);
  return image;
}

export async function deleteStoredImage(kind: ImageKind, token: string, config = readR2Config()) {
  const key = imageObjectKey(kind, token);
  const old = cache.get(key);
  if (old) { cache.delete(key); cacheBytes -= old.bytes.length; }
  if (!config) return false;
  const response = await r2Request(config, `${bucketUrl(config)}/${key}`, { method: "DELETE" });
  return response.ok || response.status === 404;
}

export type ListedObject = { key: string; lastModified: number };

function decodeXml(value: string) {
  return value.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}

/** Một trang ListObjectsV2 (tối đa 1000 khoá) dưới prefix. */
export async function listStoredImages(prefix: string, continuationToken: string | null, config: R2Config) {
  const url = new URL(bucketUrl(config));
  url.searchParams.set("list-type", "2");
  url.searchParams.set("prefix", prefix);
  url.searchParams.set("max-keys", "1000");
  if (continuationToken) url.searchParams.set("continuation-token", continuationToken);
  const response = await r2Request(config, url.toString());
  if (!response.ok) throw new Error(`R2 LIST ${response.status}`);
  const xml = await response.text();
  const objects: ListedObject[] = [];
  for (const match of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
    const key = /<Key>([\s\S]*?)<\/Key>/.exec(match[1])?.[1];
    const modified = /<LastModified>([\s\S]*?)<\/LastModified>/.exec(match[1])?.[1];
    if (key) objects.push({ key: decodeXml(key), lastModified: modified ? Date.parse(modified) : 0 });
  }
  const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
  const next = /<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/.exec(xml)?.[1];
  return { objects, next: truncated && next ? decodeXml(next) : null };
}

