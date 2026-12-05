import type { FrameImage } from "./cubeLocator";
import type { Point } from "./homography";
import { faceletCenter, isSkin, projectPoint, type CubePose } from "./cubePose";

export type Rgb = [number, number, number];
/** `occluded`: điểm lấy mẫu rơi vào vùng màu da (tay che), màu đọc được không đáng tin. */
export type StickerSample = { facelet: number; rgb: Rgb; point: Point; occluded: boolean };

function medianRgb(frame: FrameImage, cx: number, cy: number, radius: number): Rgb | null {
  const channels: number[][] = [[], [], []];
  const x0 = Math.max(0, Math.round(cx - radius));
  const x1 = Math.min(frame.width - 1, Math.round(cx + radius));
  const y0 = Math.max(0, Math.round(cy - radius));
  const y1 = Math.min(frame.height - 1, Math.round(cy + radius));
  for (let y = y0; y <= y1; y += 1)
    for (let x = x0; x <= x1; x += 1) {
      const offset = (y * frame.width + x) * 4;
      for (let c = 0; c < 3; c += 1) channels[c].push(frame.data[offset + c]);
    }
  if (!channels[0].length) return null;
  return channels.map(values => values.sort((a, b) => a - b)[values.length >> 1]) as Rgb;
}

/** Màu 27 sticker của ba mặt nhìn thấy: chiếu tâm từng facelet theo tư thế rồi lấy trung vị một ô nhỏ quanh đó. */
export function sampleVisibleStickers(frame: FrameImage, pose: CubePose): StickerSample[] {
  const unit = projectPoint(pose, 0, 0, 1.5);
  const next = projectPoint(pose, 1, 0, 1.5);
  const cell = Math.max(2, Math.hypot(next.x - unit.x, next.y - unit.y));
  const radius = Math.max(1, Math.round(cell * 0.18));
  return Array.from({ length: 27 }, (_, facelet) => {
    const [x, y, z] = faceletCenter(facelet);
    const point = projectPoint(pose, x, y, z);
    const rgb = medianRgb(frame, point.x, point.y, radius);
    // Ngoài khung hình thì không có gì để đọc: coi như bị che chứ không báo màu đen đáng tin.
    return { facelet, rgb: rgb ?? [0, 0, 0], point, occluded: rgb === null || isSkin(rgb) };
  });
}
