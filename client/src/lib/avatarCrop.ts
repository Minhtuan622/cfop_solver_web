import { BackgroundImageError, blobToDataUrl, decode, encode, release, sizeOf } from "./backgroundImage";

export const AVATAR_SOURCE_MAX_BYTES = 25 * 1024 * 1024;
export const AVATAR_OUTPUT_SIZE = 384;
export const AVATAR_STORED_MAX_BYTES = 256 * 1024;
export const AVATAR_ZOOM_MAX = 4;

export type CropView = { zoom: number; offsetX: number; offsetY: number };
export type SourceRect = { x: number; y: number; size: number };

/** Tỉ lệ vẽ ảnh để phủ kín khung vuông `viewSize` khi zoom = 1. */
function baseScale(width: number, height: number, viewSize: number): number {
  return viewSize / Math.min(width, height);
}

/** Giữ ảnh luôn phủ kín khung: không để hở viền khi kéo hay thu nhỏ. */
export function clampCrop(view: CropView, width: number, height: number, viewSize: number): CropView {
  const zoom = Math.min(AVATAR_ZOOM_MAX, Math.max(1, view.zoom));
  const scale = baseScale(width, height, viewSize) * zoom;
  const limitX = Math.max(0, (width * scale - viewSize) / 2);
  const limitY = Math.max(0, (height * scale - viewSize) / 2);
  return {
    zoom,
    offsetX: Math.min(limitX, Math.max(-limitX, view.offsetX)),
    offsetY: Math.min(limitY, Math.max(-limitY, view.offsetY)),
  };
}

/** Hình vuông của ảnh gốc đang nằm trong khung, tính bằng pixel ảnh gốc. */
export function sourceRect(view: CropView, width: number, height: number, viewSize: number): SourceRect {
  const clamped = clampCrop(view, width, height, viewSize);
  const scale = baseScale(width, height, viewSize) * clamped.zoom;
  const left = (viewSize - width * scale) / 2 + clamped.offsetX;
  const top = (viewSize - height * scale) / 2 + clamped.offsetY;
  return { x: -left / scale, y: -top / scale, size: viewSize / scale };
}

export function drawCrop(
  context: CanvasRenderingContext2D,
  image: ImageBitmap | HTMLImageElement,
  view: CropView,
  viewSize: number,
  outputSize: number
): void {
  const { width, height } = sizeOf(image);
  const rect = sourceRect(view, width, height, viewSize);
  context.imageSmoothingQuality = "high";
  context.clearRect(0, 0, outputSize, outputSize);
  context.drawImage(image, rect.x, rect.y, rect.size, rect.size, 0, 0, outputSize, outputSize);
}

export async function openAvatarSource(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (!file.type.startsWith("image/")) throw new BackgroundImageError("notImage");
  if (file.size > AVATAR_SOURCE_MAX_BYTES) throw new BackgroundImageError("tooLarge");
  try {
    return await decode(file);
  } catch {
    throw new BackgroundImageError("unreadable");
  }
}

export { release as releaseAvatarSource };

/** Cắt theo khung, thu về 384px và nén dưới 256 KB; trả về data URL gửi lên máy chủ. */
export async function renderAvatarDataUrl(
  image: ImageBitmap | HTMLImageElement,
  view: CropView,
  viewSize: number
): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_OUTPUT_SIZE;
  canvas.height = AVATAR_OUTPUT_SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw new BackgroundImageError("unreadable");
  drawCrop(context, image, view, viewSize, AVATAR_OUTPUT_SIZE);
  for (const quality of [0.88, 0.75, 0.6]) {
    const blob = await encode(canvas, quality);
    if (blob.size <= AVATAR_STORED_MAX_BYTES) return blobToDataUrl(blob);
  }
  throw new BackgroundImageError("tooLarge");
}
