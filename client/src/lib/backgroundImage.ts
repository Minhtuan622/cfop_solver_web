import { useSyncExternalStore } from "react";
import { extractPalette, type ImagePalette } from "./imagePalette";

/**
 * Ảnh nền người dùng tự tải lên.
 *
 * Ảnh nằm trong IndexedDB của máy (ảnh vài MB không hợp với localStorage). Khi đã đăng nhập,
 * BackgroundSync đẩy ảnh lên tài khoản để máy khác cũng thấy. `dirty` nghĩa là trên máy có
 * thay đổi chưa lên tài khoản; `revision` tăng mỗi lần đổi để biết lần đẩy nào còn đúng.
 */
export type BackgroundRecord = {
  blob: Blob | null;
  palette: ImagePalette | null;
  accountId: number | null;
  syncedUpdatedAt: number | null;
  dirty: boolean;
  revision: number;
};

export type BackgroundState = {
  record: BackgroundRecord;
  url: string | null;
};

export const EMPTY_BACKGROUND: BackgroundRecord = {
  blob: null,
  palette: null,
  accountId: null,
  syncedUpdatedAt: null,
  dirty: false,
  revision: 0,
};

/** Ảnh gốc lớn hơn mức này thì không nhận (ảnh vẫn được thu nhỏ trước khi lưu). */
export const BACKGROUND_SOURCE_MAX_BYTES = 25 * 1024 * 1024;
/** Khớp với BACKGROUND_IMAGE_MAX_BYTES phía máy chủ. */
export const BACKGROUND_STORED_MAX_BYTES = 2 * 1024 * 1024;

const DB_NAME = "cfop-background";
const STORE_NAME = "background";
const RECORD_KEY = "current";

let state: BackgroundState | undefined;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
      const request = run(transaction.objectStore(STORE_NAME));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

function parseRecord(value: unknown): BackgroundRecord {
  if (!value || typeof value !== "object") return EMPTY_BACKGROUND;
  const raw = value as Partial<BackgroundRecord>;
  return {
    blob: raw.blob instanceof Blob ? raw.blob : null,
    palette: raw.palette && Array.isArray(raw.palette.swatches) ? raw.palette : null,
    accountId: typeof raw.accountId === "number" ? raw.accountId : null,
    syncedUpdatedAt: typeof raw.syncedUpdatedAt === "number" ? raw.syncedUpdatedAt : null,
    dirty: raw.dirty === true,
    revision: typeof raw.revision === "number" ? raw.revision : 0,
  };
}

function setState(record: BackgroundRecord): void {
  const previous = state;
  const url =
    previous && previous.record.blob === record.blob
      ? previous.url
      : record.blob
        ? URL.createObjectURL(record.blob)
        : null;
  if (previous?.url && previous.url !== url) URL.revokeObjectURL(previous.url);
  state = { record, url };
  emit();
}

function ensureLoaded(): void {
  if (state || loading || typeof window === "undefined") return;
  loading = (async () => {
    try {
      setState(parseRecord(await withStore("readonly", store => store.get(RECORD_KEY))));
    } catch {
      // Trình duyệt chặn IndexedDB (chế độ riêng tư...): ảnh chỉ giữ tới khi tải lại trang.
      setState(EMPTY_BACKGROUND);
    }
  })();
}

export function readBackground(): BackgroundState | undefined {
  return state;
}

export async function loadBackground(): Promise<BackgroundState> {
  ensureLoaded();
  await loading;
  return state ?? { record: EMPTY_BACKGROUND, url: null };
}

export async function writeBackground(update: (current: BackgroundRecord) => BackgroundRecord): Promise<BackgroundRecord> {
  const current = (await loadBackground()).record;
  const next = update(current);
  setState(next);
  try {
    await withStore("readwrite", store => store.put(next, RECORD_KEY));
  } catch {
    // Vẫn dùng được trong phiên này dù không lưu được xuống máy.
  }
  return next;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  ensureLoaded();
  return () => listeners.delete(listener);
}

/** undefined khi chưa đọc xong IndexedDB. */
export function useBackground(): BackgroundState | undefined {
  return useSyncExternalStore(subscribe, readBackground, () => undefined);
}

/** Người dùng tự đổi ảnh trên máy này: đánh dấu cần đẩy lên tài khoản. */
export function setLocalBackground(blob: Blob | null, palette: ImagePalette | null): Promise<BackgroundRecord> {
  return writeBackground(current => ({
    ...current,
    blob,
    palette,
    dirty: true,
    revision: current.revision + 1,
  }));
}

/* ---------------- Độ rõ của ảnh nền (chỉ lưu trên máy) ---------------- */

export const BACKGROUND_PREFS_STORAGE_KEY = "cfop-background-prefs-v1";
export const BACKGROUND_STRENGTH_MIN = 10;
export const BACKGROUND_STRENGTH_MAX = 60;
export const DEFAULT_BACKGROUND_STRENGTH = 30;

export function parseBackgroundStrength(value: unknown): number {
  const raw = value && typeof value === "object" ? (value as { strength?: unknown }).strength : undefined;
  if (typeof raw !== "number" || !Number.isFinite(raw)) return DEFAULT_BACKGROUND_STRENGTH;
  return Math.round(Math.min(BACKGROUND_STRENGTH_MAX, Math.max(BACKGROUND_STRENGTH_MIN, raw)));
}

let strength: number | null = null;
const strengthListeners = new Set<() => void>();

function readStrength(): number {
  if (strength !== null) return strength;
  try {
    const raw = window.localStorage.getItem(BACKGROUND_PREFS_STORAGE_KEY);
    strength = raw ? parseBackgroundStrength(JSON.parse(raw)) : DEFAULT_BACKGROUND_STRENGTH;
  } catch {
    strength = DEFAULT_BACKGROUND_STRENGTH;
  }
  return strength;
}

export function setBackgroundStrength(value: number): void {
  strength = parseBackgroundStrength({ strength: value });
  try {
    window.localStorage.setItem(BACKGROUND_PREFS_STORAGE_KEY, JSON.stringify({ v: 1, strength }));
  } catch {
  }
  for (const listener of strengthListeners) listener();
}

export function useBackgroundStrength(): number {
  return useSyncExternalStore(
    listener => {
      strengthListeners.add(listener);
      return () => strengthListeners.delete(listener);
    },
    readStrength,
    () => DEFAULT_BACKGROUND_STRENGTH
  );
}

/* ---------------- Chuẩn bị ảnh trước khi lưu ---------------- */

export type BackgroundPrepareError = "notImage" | "tooLarge" | "unreadable";

export class BackgroundImageError extends Error {
  constructor(readonly reason: BackgroundPrepareError) {
    super(reason);
  }
}

export async function decode(source: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(source, { imageOrientation: "from-image" });
    } catch {
      // Một số trình duyệt cũ không hiểu tuỳ chọn trên; thử bằng thẻ img.
    }
  }
  const url = URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function sizeOf(image: ImageBitmap | HTMLImageElement): { width: number; height: number } {
  return "naturalWidth" in image
    ? { width: image.naturalWidth, height: image.naturalHeight }
    : { width: image.width, height: image.height };
}

export function draw(image: ImageBitmap | HTMLImageElement, longSide: number): HTMLCanvasElement {
  const { width, height } = sizeOf(image);
  const scale = Math.min(1, longSide / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new BackgroundImageError("unreadable");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      webp => {
        if (webp && webp.type === "image/webp") return resolve(webp);
        // Safari cũ không xuất được WebP: dùng JPEG.
        canvas.toBlob(jpeg => (jpeg ? resolve(jpeg) : reject(new BackgroundImageError("unreadable"))), "image/jpeg", quality);
      },
      "image/webp",
      quality
    );
  });
}

function paletteOf(image: ImageBitmap | HTMLImageElement): ImagePalette {
  const canvas = draw(image, 96);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new BackgroundImageError("unreadable");
  return extractPalette(context.getImageData(0, 0, canvas.width, canvas.height).data);
}

export function release(image: ImageBitmap | HTMLImageElement): void {
  if ("close" in image) image.close();
}

/** Thu nhỏ, nén lại và tìm gam màu của ảnh người dùng vừa chọn. */
export async function prepareBackgroundImage(file: File): Promise<{ blob: Blob; palette: ImagePalette }> {
  if (!file.type.startsWith("image/")) throw new BackgroundImageError("notImage");
  if (file.size > BACKGROUND_SOURCE_MAX_BYTES) throw new BackgroundImageError("tooLarge");
  let image: ImageBitmap | HTMLImageElement;
  try {
    image = await decode(file);
  } catch {
    throw new BackgroundImageError("unreadable");
  }
  try {
    const palette = paletteOf(image);
    const attempts: Array<[number, number]> = [
      [2560, 0.86],
      [2560, 0.76],
      [1920, 0.8],
      [1280, 0.78],
    ];
    for (const [longSide, quality] of attempts) {
      const blob = await encode(draw(image, longSide), quality);
      if (blob.size <= BACKGROUND_STORED_MAX_BYTES) return { blob, palette };
    }
    throw new BackgroundImageError("tooLarge");
  } finally {
    release(image);
  }
}

/** Tìm lại gam màu cho ảnh tải về từ tài khoản. */
export async function paletteFromBlob(blob: Blob): Promise<ImagePalette | null> {
  try {
    const image = await decode(blob);
    try {
      return paletteOf(image);
    } finally {
      release(image);
    }
  } catch {
    return null;
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl: string): Blob | null {
  const match = /^data:(image\/(?:webp|jpeg|png));base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  try {
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return new Blob([bytes], { type: match[1] });
  } catch {
    return null;
  }
}
