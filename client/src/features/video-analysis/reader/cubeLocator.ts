import type { Point } from "./homography";

export type FrameImage = { data: Uint8ClampedArray | Uint8Array; width: number; height: number };

/** Sáu đỉnh của hình lục giác bao khối, theo chiều kim đồng hồ từ đỉnh trên cùng: đỉnh, phải-trên, phải-dưới, đáy, trái-dưới, trái-trên. */
export type CubeHexagon = { top: Point; q: Point; qr: Point; r: Point; pr: Point; p: Point; center: Point };

function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** Màu nền ước lượng bằng trung vị của vành khung ảnh (nền trơn theo hướng dẫn quay). */
export function estimateBackground(frame: FrameImage): [number, number, number] {
  const channels: number[][] = [[], [], []];
  const push = (x: number, y: number) => {
    const offset = (y * frame.width + x) * 4;
    for (let c = 0; c < 3; c += 1) channels[c].push(frame.data[offset + c]);
  };
  for (let x = 0; x < frame.width; x += 2) {
    push(x, 0);
    push(x, frame.height - 1);
  }
  for (let y = 0; y < frame.height; y += 2) {
    push(0, y);
    push(frame.width - 1, y);
  }
  return [medianOf(channels[0]), medianOf(channels[1]), medianOf(channels[2])];
}

/** Mặt nạ điểm ảnh tối (thân khối đen và khe giữa các sticker), ngưỡng theo độ sáng nền. */
export function darkMask(frame: FrameImage): Uint8Array {
  const [r, g, b] = estimateBackground(frame);
  const threshold = Math.min(0.45 * Math.max(r, g, b), 75);
  const mask = new Uint8Array(frame.width * frame.height);
  for (let index = 0; index < mask.length; index += 1) {
    const offset = index * 4;
    if (Math.max(frame.data[offset], frame.data[offset + 1], frame.data[offset + 2]) < threshold) mask[index] = 1;
  }
  return mask;
}

function dilate(mask: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  const horizontal = new Uint8Array(mask.length);
  for (let y = 0; y < height; y += 1) {
    let last = -Infinity;
    for (let x = 0; x < width; x += 1) {
      if (mask[y * width + x]) last = x;
      if (x - last <= radius) horizontal[y * width + x] = 1;
    }
    last = Infinity;
    for (let x = width - 1; x >= 0; x -= 1) {
      if (mask[y * width + x]) last = x;
      if (last - x <= radius) horizontal[y * width + x] = 1;
    }
  }
  const output = new Uint8Array(mask.length);
  for (let x = 0; x < width; x += 1) {
    let last = -Infinity;
    for (let y = 0; y < height; y += 1) {
      if (horizontal[y * width + x]) last = y;
      if (y - last <= radius) output[y * width + x] = 1;
    }
    last = Infinity;
    for (let y = height - 1; y >= 0; y -= 1) {
      if (horizontal[y * width + x]) last = y;
      if (last - y <= radius) output[y * width + x] = 1;
    }
  }
  return output;
}

/** Điểm ảnh của thành phần liên thông lớn nhất (4 láng giềng). */
function largestComponent(mask: Uint8Array, width: number, height: number): number[] {
  const seen = new Uint8Array(mask.length);
  let best: number[] = [];
  const stack: number[] = [];
  for (let start = 0; start < mask.length; start += 1) {
    if (!mask[start] || seen[start]) continue;
    const component: number[] = [];
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const index = stack.pop()!;
      component.push(index);
      const x = index % width;
      const y = (index - x) / width;
      if (x > 0 && mask[index - 1] && !seen[index - 1]) (seen[index - 1] = 1), stack.push(index - 1);
      if (x < width - 1 && mask[index + 1] && !seen[index + 1]) (seen[index + 1] = 1), stack.push(index + 1);
      if (y > 0 && mask[index - width] && !seen[index - width]) (seen[index - width] = 1), stack.push(index - width);
      if (y < height - 1 && mask[index + width] && !seen[index + width]) (seen[index + width] = 1), stack.push(index + width);
    }
    if (component.length > best.length) best = component;
  }
  return best;
}

function cross(o: Point, a: Point, b: Point): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/** Bao lồi (Andrew). Trong hệ toạ độ ảnh (y xuống) kết quả đi theo chiều kim đồng hồ trên màn hình. */
export function convexHull(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length < 3) return sorted;
  const lower: Point[] = [];
  for (const point of sorted) {
    while (lower.length >= 2 && cross(lower.at(-2)!, lower.at(-1)!, point) <= 0) lower.pop();
    lower.push(point);
  }
  const upper: Point[] = [];
  for (const point of [...sorted].reverse()) {
    while (upper.length >= 2 && cross(upper.at(-2)!, upper.at(-1)!, point) <= 0) upper.pop();
    upper.push(point);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

function triangleArea(a: Point, b: Point, c: Point): number {
  return Math.abs(cross(a, b, c)) / 2;
}

/** Rút gọn đa giác lồi về `count` đỉnh bằng cách bỏ dần đỉnh đóng góp diện tích nhỏ nhất. */
export function simplifyPolygon(polygon: readonly Point[], count: number): Point[] {
  const points = [...polygon];
  while (points.length > count) {
    let smallest = Infinity;
    let index = 0;
    for (let i = 0; i < points.length; i += 1) {
      const area = triangleArea(points.at(i - 1)!, points[i], points[(i + 1) % points.length]);
      if (area < smallest) {
        smallest = area;
        index = i;
      }
    }
    points.splice(index, 1);
  }
  return points;
}

function signedArea(polygon: readonly Point[]): number {
  let sum = 0;
  polygon.forEach((point, index) => {
    const next = polygon[(index + 1) % polygon.length];
    sum += point.x * next.y - next.x * point.y;
  });
  return sum / 2;
}

/**
 * Tìm khối trong khung hình: thân khối là các điểm ảnh tối, nối lại bằng giãn nở rồi lấy thành phần lớn nhất,
 * bao lồi rút về lục giác. Trả null nếu không đủ lớn để tin được.
 */
export function locateCube(frame: FrameImage, minPixels = 400): CubeHexagon | null {
  const { width, height } = frame;
  const dark = darkMask(frame);
  const radius = Math.max(1, Math.round(width / 200));
  const component = largestComponent(dilate(dark, width, height, radius), width, height);
  const points: Point[] = [];
  for (const index of component) {
    if (!dark[index]) continue;
    const x = index % width;
    points.push({ x, y: (index - x) / width });
  }
  if (points.length < minPixels) return null;
  let hull = convexHull(points);
  if (hull.length < 6) return null;
  hull = simplifyPolygon(hull, 6);
  if (signedArea(hull) < 0) hull.reverse();
  const topIndex = hull.reduce((best, point, index) => (point.y < hull[best].y ? index : best), 0);
  const [top, q, qr, r, pr, p] = hull.map((_, offset) => hull[(topIndex + offset) % 6]);
  return { top, q, qr, r, pr, p, center: estimateCenter({ top, q, qr, r, pr, p }) };
}

/**
 * Góc gần nhất của khối (UFR) từ ba quan hệ hình bình hành: C = p + q − top = q + r − qr = r + p − pr,
 * lấy trung bình để giảm sai số do phối cảnh.
 */
export function estimateCenter(hexagon: Pick<CubeHexagon, "top" | "q" | "qr" | "r" | "pr" | "p">): Point {
  const a = { x: hexagon.p.x + hexagon.q.x - hexagon.top.x, y: hexagon.p.y + hexagon.q.y - hexagon.top.y };
  const b = { x: hexagon.q.x + hexagon.r.x - hexagon.qr.x, y: hexagon.q.y + hexagon.r.y - hexagon.qr.y };
  const c = { x: hexagon.r.x + hexagon.p.x - hexagon.pr.x, y: hexagon.r.y + hexagon.p.y - hexagon.pr.y };
  return { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 };
}
