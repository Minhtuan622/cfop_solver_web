import { FEED_IMAGE_LONG_SIDE, FEED_IMAGE_MAX_BYTES } from "@shared/feed";
import { blobToDataUrl, decode, draw, encode, release } from "@/lib/backgroundImage";

/** Ảnh gốc lớn hơn mức này thì khỏi thử (thường là file RAW hay ảnh panorama rất lớn). */
export const FEED_IMAGE_SOURCE_MAX_BYTES = 30 * 1024 * 1024;

export type FeedImageError = "notImage" | "tooLarge" | "unreadable";

export class FeedImagePrepareError extends Error {
  constructor(readonly reason: FeedImageError) {
    super(reason);
  }
}

export type PreparedFeedImage = { dataUrl: string; width: number; height: number };

/** Xoay theo EXIF, thu cạnh dài về 1600px rồi nén WebP (JPEG trên Safari cũ) cho vừa 800 KB. */
export async function prepareFeedImage(file: File): Promise<PreparedFeedImage> {
  if (!file.type.startsWith("image/")) throw new FeedImagePrepareError("notImage");
  if (file.size > FEED_IMAGE_SOURCE_MAX_BYTES) throw new FeedImagePrepareError("tooLarge");
  let image: ImageBitmap | HTMLImageElement;
  try {
    image = await decode(file);
  } catch {
    throw new FeedImagePrepareError("unreadable");
  }
  try {
    const attempts: Array<[number, number]> = [
      [FEED_IMAGE_LONG_SIDE, 0.82],
      [FEED_IMAGE_LONG_SIDE, 0.7],
      [1280, 0.72],
      [1024, 0.68],
    ];
    for (const [longSide, quality] of attempts) {
      const canvas = draw(image, longSide);
      const blob = await encode(canvas, quality);
      if (blob.size <= FEED_IMAGE_MAX_BYTES) return { dataUrl: await blobToDataUrl(blob), width: canvas.width, height: canvas.height };
    }
    throw new FeedImagePrepareError("tooLarge");
  } catch (error) {
    if (error instanceof FeedImagePrepareError) throw error;
    throw new FeedImagePrepareError("unreadable");
  } finally {
    release(image);
  }
}

