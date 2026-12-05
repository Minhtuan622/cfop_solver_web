import { faceletCenter, rgbToLab, type Rgb } from "../reader";

type Lab = [number, number, number];

/** Màu chuẩn của bộ màu phổ thông, chỉ dùng để khởi tạo các cụm; kết quả theo màu thật trong video. */
const STANDARD_COLORS: readonly Rgb[] = [
  [235, 235, 235],
  [235, 215, 40],
  [190, 30, 40],
  [240, 120, 30],
  [30, 70, 190],
  [30, 160, 70],
];

/** Giống khoảng cách của ColorPalette: giảm trọng số độ sáng vì ánh sáng đổi giữa các mặt. */
const distance = (a: Lab, b: Lab) => Math.hypot(0.5 * (a[0] - b[0]), a[1] - b[1], a[2] - b[2]);

export type ColorClusters = {
  centers: Lab[];
  /** Cụm gần nhất, kèm độ chênh với cụm gần nhì (lớn là chắc chắn). */
  assign: (rgb: Rgb) => { cluster: number; margin: number };
};

/** K-means 6 cụm trong Lab, khởi tạo từ màu chuẩn: học màu thật của khối từ chính video mà không cần biết khối đang ở trạng thái nào. */
export function clusterColors(samples: readonly Rgb[], iterations = 12): ColorClusters {
  const labs = samples.map(rgbToLab);
  const centers = STANDARD_COLORS.map(rgbToLab);
  const nearest = (lab: Lab) => {
    let best = 0;
    let bestDistance = Infinity;
    let second = Infinity;
    centers.forEach((center, index) => {
      const d = distance(lab, center);
      if (d < bestDistance) {
        second = bestDistance;
        bestDistance = d;
        best = index;
      } else if (d < second) second = d;
    });
    return { cluster: best, margin: second - bestDistance };
  };
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (const lab of labs) {
      const { cluster } = nearest(lab);
      sums[cluster][0] += lab[0];
      sums[cluster][1] += lab[1];
      sums[cluster][2] += lab[2];
      sums[cluster][3] += 1;
    }
    sums.forEach((sum, index) => {
      if (sum[3] > 0) centers[index] = [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3]];
    });
  }
  return { centers, assign: rgb => nearest(rgbToLab(rgb)) };
}

/** Khối con (cubie) mà một facelet nhìn thấy thuộc về, theo vị trí trong khung camera. */
function cubieKey(facelet: number): string {
  return faceletCenter(facelet)
    .map(value => Math.max(-1, Math.min(1, Math.round(value))))
    .join(",");
}
const CUBIE_OF = Array.from({ length: 27 }, (_, facelet) => cubieKey(facelet));

/** Đếm số lần hai cụm màu cùng nằm trên một khối con ở cùng một lần quan sát; hai màu đối diện không bao giờ chung khối con. */
export function adjacencyCounts(looks: readonly (readonly (number | null)[])[]): number[][] {
  const counts = Array.from({ length: 6 }, () => Array<number>(6).fill(0));
  for (const look of looks) {
    const byCubie = new Map<string, number[]>();
    look.forEach((cluster, facelet) => {
      if (cluster === null) return;
      byCubie.set(CUBIE_OF[facelet], [...(byCubie.get(CUBIE_OF[facelet]) ?? []), cluster]);
    });
    for (const group of byCubie.values())
      for (let i = 0; i < group.length; i += 1)
        for (let j = i + 1; j < group.length; j += 1) {
          if (group[i] === group[j]) continue;
          counts[group[i]][group[j]] += 1;
          counts[group[j]][group[i]] += 1;
        }
  }
  return counts;
}

function matchings(items: readonly number[]): number[][][] {
  if (!items.length) return [[]];
  const [first, ...rest] = items;
  return rest.flatMap((partner, index) => matchings(rest.filter((_, other) => other !== index)).map(tail => [[first, partner], ...tail]));
}
const ALL_MATCHINGS = matchings([0, 1, 2, 3, 4, 5]);

/** Ghép 6 cụm thành 3 cặp đối diện sao cho tổng số lần kề nhau là ít nhất. Trả về `opposite[cụm]`. */
export function oppositePairs(counts: readonly (readonly number[])[]): number[] {
  let best = ALL_MATCHINGS[0];
  let bestCost = Infinity;
  for (const matching of ALL_MATCHINGS) {
    const cost = matching.reduce((sum, [a, b]) => sum + counts[a][b], 0);
    if (cost < bestCost) {
      bestCost = cost;
      best = matching;
    }
  }
  const opposite = Array<number>(6).fill(0);
  for (const [a, b] of best) {
    opposite[a] = b;
    opposite[b] = a;
  }
  return opposite;
}

/** Mặt (U/R/F: facelet 0–8, 9–17, 18–26) nếu gần như đồng màu thì trả về cụm màu đó. */
export function uniformFaceClusters(look: readonly (number | null)[]): [number, number, number] | null {
  const result: number[] = [];
  for (let face = 0; face < 3; face += 1) {
    const counts = Array<number>(6).fill(0);
    let seen = 0;
    for (let i = 0; i < 9; i += 1) {
      const cluster = look[face * 9 + i];
      if (cluster === null) continue;
      counts[cluster] += 1;
      seen += 1;
    }
    const top = counts.indexOf(Math.max(...counts));
    if (seen < 5 || counts[top] < seen - 1) return null;
    result.push(top);
  }
  return new Set(result).size === 3 ? (result as [number, number, number]) : null;
}
