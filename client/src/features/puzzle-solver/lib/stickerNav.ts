/** Đi lại giữa các ô của lưới sticker bằng bàn phím, không phụ thuộc hình dạng khối. */
export type NavSticker = { id: string; face: string; x: number; y: number };

export type NavKey =
  | "ArrowUp"
  | "ArrowDown"
  | "ArrowLeft"
  | "ArrowRight"
  | "Home"
  | "End"
  | "PageUp"
  | "PageDown";

export const NAV_KEYS: ReadonlySet<string> = new Set<NavKey>([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);

export function polygonPoints(points: string): Array<[number, number]> {
  const numbers = points.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i + 1 < numbers.length; i += 2) pairs.push([numbers[i]!, numbers[i + 1]!]);
  return pairs;
}

export function navSticker(id: string, face: string, points: string): NavSticker {
  const pairs = polygonPoints(points);
  const count = pairs.length || 1;
  return {
    id,
    face,
    x: pairs.reduce((sum, [x]) => sum + x, 0) / count,
    y: pairs.reduce((sum, [, y]) => sum + y, 0) / count,
  };
}

/**
 * Tâm của khối có nhiều hướng nên lưới vẽ chồng vài ô cùng một chỗ. Chỉ giữ ô nằm trên cùng
 * (ô vẽ sau) để bàn phím và trình đọc màn hình thấy đúng số ô đang hiện.
 */
export function visibleStickers<T extends { face: string; points: string }>(stickers: readonly T[]): T[] {
  const top = new Map(stickers.map(sticker => [`${sticker.face}|${sticker.points}`, sticker]));
  return Array.from(top.values());
}

/** viewBox vừa khít một nhóm ô, dùng khi phóng to từng mặt. */
export function faceViewBox(points: readonly string[]): string {
  const all = points.flatMap(polygonPoints);
  const xs = all.map(([x]) => x);
  const ys = all.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const width = Math.max(...xs) - minX;
  const height = Math.max(...ys) - minY;
  const pad = Math.max(width, height) * 0.04;
  return [minX - pad, minY - pad, width + pad * 2, height + pad * 2].map(value => value.toFixed(2)).join(" ");
}

/** Thứ tự đọc trong một mặt: trên xuống, trái sang phải. */
export function readingOrder(stickers: readonly NavSticker[]): NavSticker[] {
  return [...stickers].sort((a, b) => (Math.abs(a.y - b.y) > 1 ? a.y - b.y : a.x - b.x));
}

/** Hàng và cột nếu mặt là lưới vuông (khối lập phương); khối khác chỉ đánh số thứ tự. */
export function gridPosition(face: readonly NavSticker[], id: string): { row: number; column: number } | null {
  const distinct = (values: number[]) =>
    values.sort((a, b) => a - b).filter((value, index, all) => index === 0 || value - all[index - 1]! > 1);
  const xs = distinct(face.map(item => item.x));
  const ys = distinct(face.map(item => item.y));
  if (xs.length * ys.length !== face.length || xs.length !== ys.length) return null;
  const current = face.find(item => item.id === id);
  if (!current) return null;
  const nearest = (values: number[], value: number) =>
    values.reduce((best, item, index) => (Math.abs(item - value) < Math.abs(values[best]! - value) ? index : best), 0);
  return { row: nearest(ys, current.y) + 1, column: nearest(xs, current.x) + 1 };
}

/**
 * Ô kế tiếp theo phím. Mũi tên đi tới ô gần nhất về phía đó (ưu tiên cùng hàng/cột),
 * PageUp/PageDown đổi mặt, Home/End tới ô đầu/cuối của mặt.
 */
export function nextSticker(stickers: readonly NavSticker[], currentId: string, key: NavKey): string {
  const current = stickers.find(item => item.id === currentId);
  if (!current) return stickers[0]?.id ?? currentId;
  const face = readingOrder(stickers.filter(item => item.face === current.face));
  if (key === "Home") return face[0]!.id;
  if (key === "End") return face[face.length - 1]!.id;
  if (key === "PageUp" || key === "PageDown") {
    const faces = Array.from(new Set(stickers.map(item => item.face)));
    const at = faces.indexOf(current.face);
    const target = faces[(at + (key === "PageDown" ? 1 : faces.length - 1)) % faces.length]!;
    return readingOrder(stickers.filter(item => item.face === target))[0]!.id;
  }
  const horizontal = key === "ArrowLeft" || key === "ArrowRight";
  // Mặt không phải lưới vuông (Skewb, Pyraminx, Megaminx) có ô nằm chéo nhau: trái/phải đi lần
  // lượt theo thứ tự đọc để không ô nào bị bỏ qua.
  if (horizontal && !gridPosition(face, current.id)) {
    const faces = Array.from(new Set(stickers.map(item => item.face)));
    const order = faces.flatMap(name => readingOrder(stickers.filter(item => item.face === name)));
    const at = order.findIndex(item => item.id === current.id);
    return order[(at + (key === "ArrowRight" ? 1 : order.length - 1)) % order.length]!.id;
  }
  const sign = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1;
  let best = current.id;
  let bestScore = Infinity;
  for (const item of stickers) {
    const along = sign * (horizontal ? item.x - current.x : item.y - current.y);
    if (along <= 1) continue;
    const across = Math.abs(horizontal ? item.y - current.y : item.x - current.x);
    const score = along + across * 3;
    if (score < bestScore) {
      bestScore = score;
      best = item.id;
    }
  }
  return best;
}
