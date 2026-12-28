import type { FrameImage } from "./cubeLocator";
import type { Point } from "./homography";
import { cameraFacingFaces, faceletCenter, isSkin, projectPoint, type CubePose } from "./cubePose";

export type Rgb = [number, number, number];
/** `occluded`: mặt khuất, ngoài ảnh hoặc vùng màu da (tay che), nên màu đọc không đáng tin. */
export type StickerSample = { facelet: number; rgb: Rgb; point: Point; occluded: boolean };

/** Sample a central patch in the sticker's own plane. The same world-space
 * fraction projects to a thin trapezoid on a foreshortened face, rather than
 * a square that can cross the seam into neighbouring stickers. */
function medianStickerRgb(frame: FrameImage, pose: CubePose, facelet: number): Rgb | null {
  const [x, y, z] = faceletCenter(facelet);
  const face = Math.floor(facelet / 9);
  const channels: number[][] = [[], [], []];
  const pixels = new Set<number>();
  for (const u of [-0.22, -0.11, 0, 0.11, 0.22])
    for (const v of [-0.22, -0.11, 0, 0.11, 0.22]) {
      const sample = face === 0
        ? projectPoint(pose, x + u, y, z + v)
        : face === 1
          ? projectPoint(pose, x, y + v, z + u)
          : projectPoint(pose, x + u, y + v, z);
      const px = Math.round(sample.x);
      const py = Math.round(sample.y);
      if (px < 0 || px >= frame.width || py < 0 || py >= frame.height) continue;
      const pixel = py * frame.width + px;
      if (pixels.has(pixel)) continue;
      pixels.add(pixel);
      for (let c = 0; c < 3; c++) channels[c].push(frame.data[pixel * 4 + c]);
    }
  if (!channels[0].length) return null;
  return channels.map(values => values.sort((a, b) => a - b)[values.length >> 1]) as Rgb;
}

/** Màu 27 sticker của ba mặt nhìn thấy: lấy trung vị vùng giữa từng facelet theo phép chiếu của mặt đó. */
export function sampleVisibleStickers(frame: FrameImage, pose: CubePose): StickerSample[] {
  const cameraFacing = cameraFacingFaces(pose);
  return Array.from({ length: 27 }, (_, facelet) => {
    const [x, y, z] = faceletCenter(facelet);
    const point = projectPoint(pose, x, y, z);
    // A hidden plane may project onto pixels of a front face, hand or
    // background. Those pixels are not evidence for its sticker colours.
    const rgb = cameraFacing[Math.floor(facelet / 9)] ? medianStickerRgb(frame, pose, facelet) : null;
    // Ngoài khung hình thì không có gì để đọc: coi như bị che chứ không báo màu đen đáng tin.
    return { facelet, rgb: rgb ?? [0, 0, 0], point, occluded: rgb === null || isSkin(rgb) };
  });
}
