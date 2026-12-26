/**
 * Mũ, kính, khăn và bao lì xì, viết thành chuỗi SVG. Mọi giá trị là hằng số, không nhận chữ từ người dùng.
 * Đồ được vẽ theo "đầu" của linh vật: góc trái trên mặt trước (x, y), cạnh h, và độ cao mắt.
 */
import type { WardrobeItem, Worn } from "@/lib/wardrobe";

const INK = "#2b2521";
const GOLD = "#f0c13a";
const RED = "#d8473d";

export type Head = { x: number; y: number; h: number; eye: number; c: (color: string) => string };

const round = (value: number) => Math.round(value * 10) / 10;
const points = (list: [number, number][]) => list.map(([x, y]) => `${round(x)},${round(y)}`).join(" ");
const shape = (list: [number, number][], fill: string, width = 3) =>
  `<polygon points="${points(list)}" fill="${fill}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"/>`;
const circle = (cx: number, cy: number, r: number, fill: string, width = 3) =>
  `<circle cx="${round(cx)}" cy="${round(cy)}" r="${round(r)}" fill="${fill}" stroke="${INK}" stroke-width="${width}"/>`;
const line = (x1: number, y1: number, x2: number, y2: number, color: string, width: number) =>
  `<line x1="${round(x1)}" y1="${round(y1)}" x2="${round(x2)}" y2="${round(y2)}" stroke="${color}" stroke-width="${round(width)}" stroke-linecap="round"/>`;

/** Tâm mặt trên của khối đầu, nơi đặt mũ. */
const crownOf = ({ x, y, h }: Head) => [x + h * 0.64, y - h * 0.12] as const;

/** Mũ giải thưởng: cúp vàng, mầm cây và vương miện quán quân. */
function prizeHat(item: WardrobeItem, head: Head): string {
  const { h, c } = head;
  const [cx, base] = crownOf(head);
  if (item === "hat-cup")
    return (
      `<path d="M ${round(cx - h * 0.2)} ${round(base - h * 0.29)} C ${round(cx - h * 0.4)} ${round(base - h * 0.31)} ${round(cx - h * 0.36)} ${round(base - h * 0.13)} ${round(cx - h * 0.15)} ${round(base - h * 0.15)} M ${round(cx + h * 0.2)} ${round(base - h * 0.29)} C ${round(cx + h * 0.4)} ${round(base - h * 0.31)} ${round(cx + h * 0.36)} ${round(base - h * 0.13)} ${round(cx + h * 0.15)} ${round(base - h * 0.15)}" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>` +
      shape([[cx - h * 0.21, base - h * 0.35], [cx + h * 0.21, base - h * 0.35], [cx + h * 0.13, base - h * 0.14], [cx + h * 0.04, base - h * 0.09], [cx + h * 0.04, base - h * 0.04], [cx - h * 0.04, base - h * 0.04], [cx - h * 0.04, base - h * 0.09], [cx - h * 0.13, base - h * 0.14]], c(GOLD)) +
      shape([[cx - h * 0.14, base - h * 0.04], [cx + h * 0.14, base - h * 0.04], [cx + h * 0.17, base + h * 0.04], [cx - h * 0.17, base + h * 0.04]], c("#c58a2b")) +
      shape(star(cx, base - h * 0.25, h * 0.065), c("#f4f1e8"), 2)
    );
  if (item === "hat-sprout") {
    const leaf = (side: number) =>
      `<path d="M ${round(cx)} ${round(base - h * 0.2)} C ${round(cx + side * h * 0.08)} ${round(base - h * 0.42)} ${round(cx + side * h * 0.3)} ${round(base - h * 0.42)} ${round(cx + side * h * 0.34)} ${round(base - h * 0.32)} C ${round(cx + side * h * 0.26)} ${round(base - h * 0.17)} ${round(cx + side * h * 0.08)} ${round(base - h * 0.14)} ${round(cx)} ${round(base - h * 0.2)} Z" fill="${c("#5cb96c")}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
    return line(cx, base, cx, base - h * 0.2, c("#3f9a62"), h * 0.055) + leaf(-1) + leaf(1);
  }
  const w = h * 0.4;
  return (
    shape([[cx - w, base + h * 0.04], [cx - w * 1.15, base - h * 0.3], [cx - w * 0.58, base - h * 0.17], [cx - w * 0.36, base - h * 0.38], [cx, base - h * 0.2], [cx + w * 0.36, base - h * 0.38], [cx + w * 0.58, base - h * 0.17], [cx + w * 1.15, base - h * 0.3], [cx + w, base + h * 0.04]], c(GOLD)) +
    `<rect x="${round(cx - w)}" y="${round(base - h * 0.05)}" width="${round(w * 2)}" height="${round(h * 0.09)}" rx="3" fill="${c(RED)}" stroke="${INK}" stroke-width="3"/>` +
    [-0.6, 0, 0.6].map(at => circle(cx + w * at, base - h * 0.005, h * 0.028, c("#f4f1e8"), 2)).join("")
  );
}

function hat(item: WardrobeItem, head: Head): string {
  const { h, c } = head;
  const [cx, base] = crownOf(head);
  if (item === "hat-cup" || item === "hat-sprout" || item === "hat-champion") return prizeHat(item, head);
  if (item === "hat-nonla") {
    const left = cx - h * 0.56;
    const right = cx + h * 0.56;
    return (
      shape([[left, base], [cx, base - h * 0.4], [right, base], [cx, base + h * 0.09]], c("#f3dfae")) +
      line(cx - h * 0.3, base - h * 0.17, cx + h * 0.3, base - h * 0.17, c("#c9a86a"), 2.5) +
      line(cx - h * 0.42, base - h * 0.07, cx + h * 0.42, base - h * 0.07, c("#c9a86a"), 2.5)
    );
  }
  if (item === "hat-beanie")
    return (
      `<path d="M ${round(cx - h * 0.34)} ${round(base)} C ${round(cx - h * 0.34)} ${round(base - h * 0.42)} ${round(cx + h * 0.34)} ${round(base - h * 0.42)} ${round(cx + h * 0.34)} ${round(base)} Z" fill="${c("#3d6fd2")}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
      `<rect x="${round(cx - h * 0.37)}" y="${round(base - h * 0.06)}" width="${round(h * 0.74)}" height="${round(h * 0.11)}" rx="5" fill="${c("#f4f1e8")}" stroke="${INK}" stroke-width="3"/>` +
      circle(cx, base - h * 0.34, h * 0.075, c("#f4f1e8"))
    );
  if (item === "hat-crown") {
    const w = h * 0.3;
    return (
      shape([[cx - w, base + h * 0.03], [cx - w * 1.1, base - h * 0.27], [cx - w * 0.45, base - h * 0.14], [cx, base - h * 0.34], [cx + w * 0.45, base - h * 0.14], [cx + w * 1.1, base - h * 0.27], [cx + w, base + h * 0.03]], c(GOLD)) +
      circle(cx, base - h * 0.06, h * 0.045, c(RED), 2)
    );
  }
  return (
    shape([[cx - h * 0.24, base + h * 0.02], [cx + h * 0.02, base - h * 0.4], [cx + h * 0.24, base + h * 0.02]], c(RED)) +
    line(cx - h * 0.13, base - h * 0.14, cx + h * 0.13, base - h * 0.1, c(GOLD), h * 0.06) +
    circle(cx + h * 0.02, base - h * 0.4, h * 0.065, c(GOLD))
  );
}

function star(cx: number, cy: number, r: number): [number, number][] {
  return Array.from({ length: 10 }, (_, i) => {
    const angle = (Math.PI * i) / 5 - Math.PI / 2;
    const reach = i % 2 ? r * 0.55 : r;
    return [cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach] as [number, number];
  });
}

function glasses(item: WardrobeItem, { x, y, h, eye, c }: Head): string {
  const cy = y + h * eye;
  const centers = [x + h * 0.29, x + h * 0.71];
  const r = h * 0.165;
  const bridge = line(centers[0]! + r, cy, centers[1]! - r, cy, INK, 4) + line(centers[0]! - r, cy, x, cy - h * 0.03, INK, 4) + line(centers[1]! + r, cy, x + h, cy - h * 0.03, INK, 4);
  const lens = (cx: number) => {
    if (item === "glasses-gold")
      return (
        `<rect x="${round(cx - r)}" y="${round(cy - r * 0.78)}" width="${round(r * 2)}" height="${round(r * 1.56)}" rx="${round(r * 0.32)}" fill="#fff3bf" fill-opacity="0.35" stroke="${c(GOLD)}" stroke-width="6"/>` +
        line(cx - r * 0.55, cy + r * 0.2, cx - r * 0.1, cy - r * 0.35, "#ffffff", 3) +
        line(cx, cy + r * 0.28, cx + r * 0.3, cy - r * 0.08, "#ffffff", 3)
      );
    if (item === "glasses-round") return `<circle cx="${round(cx)}" cy="${round(cy)}" r="${round(r)}" fill="#ffffff" fill-opacity="0.18" stroke="${INK}" stroke-width="4"/>`;
    if (item === "glasses-shades")
      return (
        `<rect x="${round(cx - r)}" y="${round(cy - r * 0.72)}" width="${round(r * 2)}" height="${round(r * 1.5)}" rx="${round(r * 0.55)}" fill="${INK}" stroke="${INK}" stroke-width="3"/>` +
        line(cx - r * 0.5, cy - r * 0.35, cx - r * 0.1, cy - r * 0.35, "#ffffff", 3)
      );
    if (item === "glasses-heart")
      return `<path d="M ${round(cx)} ${round(cy + r)} C ${round(cx - r * 1.7)} ${round(cy)} ${round(cx - r * 0.8)} ${round(cy - r * 1.35)} ${round(cx)} ${round(cy - r * 0.45)} C ${round(cx + r * 0.8)} ${round(cy - r * 1.35)} ${round(cx + r * 1.7)} ${round(cy)} ${round(cx)} ${round(cy + r)} Z" fill="${c("#f07f8c")}" fill-opacity="0.45" stroke="${c(RED)}" stroke-width="4" stroke-linejoin="round"/>`;
    return `<polygon points="${points(star(cx, cy, r * 1.35))}" fill="${c(GOLD)}" fill-opacity="0.45" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  };
  return bridge + centers.map(lens).join("");
}

const SCARVES: Record<string, readonly [string, string]> = {
  "scarf-red": [RED, "#ae322b"],
  "scarf-stripe": ["#3f9a62", "#f4f1e8"],
  "scarf-blue": ["#3d6fd2", "#2b519e"],
  "scarf-gold": [GOLD, RED],
  "scarf-flame": ["#e8762d", GOLD],
};

/** Ba ngọn lửa trên khăn của giải Chăm chỉ nhất. */
function flames(x: number, top: number, h: number, tall: number, c: Head["c"]) {
  return [0.18, 0.44, 0.7]
    .map(at => {
      const left = x + h * at - h * 0.08;
      const bottom = top + tall - 1;
      return shape([[left, bottom], [left + h * 0.02, bottom - tall * 0.7], [left + h * 0.06, bottom - tall * 0.35], [left + h * 0.1, bottom - tall * 1.05], [left + h * 0.16, bottom]], c(GOLD), 2);
    })
    .join("");
}

function scarf(item: WardrobeItem, { x, y, h, c }: Head): string {
  const [main, trim] = SCARVES[item]!.map(c) as [string, string];
  const top = y + h * 0.93;
  const tall = h * 0.13;
  const depth = h * 0.28;
  const stripes = [0.14, 0.34, 0.54].map(at => line(x + h * at, top + 2, x + h * at - tall * 0.45, top + tall - 2, trim, h * 0.045)).join("");
  return (
    shape([[x + h, top], [x + h + depth, top - depth], [x + h + depth, top - depth + tall], [x + h, top + tall]], trim) +
    `<rect x="${round(x - 3)}" y="${round(top)}" width="${round(h + 4)}" height="${round(tall)}" rx="4" fill="${main}" stroke="${INK}" stroke-width="3"/>` +
    (item === "scarf-stripe" || item === "scarf-gold" ? stripes : "") +
    (item === "scarf-flame" ? flames(x, top, h, tall, c) : "") +
    shape([[x + h * 0.68, top + tall * 0.6], [x + h * 0.86, top + tall * 0.6], [x + h * 0.9, top + h * 0.3], [x + h * 0.72, top + h * 0.32]], main) +
    line(x + h * 0.73, top + h * 0.25, x + h * 0.88, top + h * 0.235, trim, h * 0.035)
  );
}

export function wardrobeSvg(worn: Worn, head: Head): string {
  return (worn.scarf ? scarf(worn.scarf, head) : "") + (worn.glasses ? glasses(worn.glasses, head) : "") + (worn.hat ? hat(worn.hat, head) : "");
}

/**
 * Hình riêng của một món để bày trong tủ. Nền tự vẽ để nét đen vẫn rõ ở giao diện tối;
 * món đang mặc có nền vàng và dấu tích.
 */
export function itemSvg(item: WardrobeItem, worn = false): { viewBox: string; markup: string } {
  const head: Head = { x: 0, y: 0, h: 100, eye: 0.34, c: color => color };
  const [art, left, top, width, height] = item.startsWith("hat-")
    ? ([hat(item, head), -12, -72, 152, 88] as const)
    : item.startsWith("glasses-")
      ? ([glasses(item, head), -26, -9, 152, 88] as const)
      : ([scarf(item, head), -12, 50, 152, 88] as const);
  const plate = `<rect x="${left}" y="${top}" width="${width}" height="${height}" rx="18" fill="${worn ? "#fbe3a0" : "#f4f0e8"}"/>`;
  const tick = worn
    ? `<circle cx="${left + width - 17}" cy="${top + 17}" r="11" fill="#2c7348"/><path d="M ${left + width - 22} ${top + 17} l 4 4 l 7 -8" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`
    : "";
  return { viewBox: `${left} ${top} ${width} ${height}`, markup: plate + art + tick };
}

/** Bao lì xì đỏ có nút vàng hình ô khối. */
export const ENVELOPE_SVG =
  `<rect x="6" y="3" width="36" height="58" rx="5" fill="${RED}" stroke="${INK}" stroke-width="2.5"/>` +
  `<path d="M6 8 Q24 30 42 8" fill="none" stroke="${GOLD}" stroke-width="2.5"/>` +
  `<circle cx="24" cy="36" r="10" fill="${GOLD}" stroke="${INK}" stroke-width="2"/>` +
  [0, 1, 2].flatMap(row => [0, 1, 2].map(col => `<rect x="${18.5 + col * 3.8}" y="${30.5 + row * 3.8}" width="3.2" height="3.2" rx="0.6" fill="${RED}"/>`)).join("");
