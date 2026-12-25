/**
 * Hình 12 linh vật con giáp dạng khối Rubik, viết thành chuỗi SVG.
 * Mọi giá trị là hằng số trong file này, không nhận chữ từ người dùng.
 */
import type { MascotAnimal, MascotSize } from "@/lib/mascot";
import type { Worn } from "@/lib/wardrobe";
import { wardrobeSvg, type Head } from "./wardrobeSvg";

/** Màu sticker của khối, giữ nguyên ở mọi giao diện nên không lấy theo token. */
const INK = "#2b2521";
const BASE = 210;
const CENTER = 120;
/** Cạnh mặt trước theo cỡ 1×1 tới 7×7. */
const WIDTH = { 1: 84, 2: 92, 3: 100, 4: 108, 5: 116, 6: 124, 7: 132 } as const;
/** Độ sâu của mặt trên và mặt bên so với cạnh khối. */
const DEPTH = 0.28;
export const MASCOT_VIEW_BOX = "-8 -46 272 266";

type Point = [number, number];
type Mood = "calm" | "joy" | "sleep";
type Body = { x: number; y: number; s: number; cells: MascotSize; mood: Mood; c: (color: string) => string };
type Colors = { front: string; top: string; side: string };

const round = (value: number) => Math.round(value * 10) / 10;
const n = (strings: TemplateStringsArray, ...values: (number | string)[]) =>
  strings.reduce((out, part, index) => {
    const value = values[index];
    return out + part + (value === undefined ? "" : typeof value === "number" ? round(value) : value);
  }, "");

/** Lúc ngủ mọi màu nhạt đi. */
function fade(color: string) {
  const mix = [216, 213, 207];
  const parts = [1, 3, 5].map((at, i) => Math.round(parseInt(color.slice(at, at + 2), 16) * 0.55 + mix[i]! * 0.45));
  return `#${parts.map(part => part.toString(16).padStart(2, "0")).join("")}`;
}

const shape = (points: Point[], fill: string, width = 3) =>
  `<polygon points="${points.map(([px, py]) => `${round(px)},${round(py)}`).join(" ")}" fill="${fill}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"/>`;
const oval = (cx: number, cy: number, rx: number, ry: number, fill: string, width = 3, turn = 0) =>
  n`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${INK}" stroke-width="${width}" transform="rotate(${turn} ${cx} ${cy})"/>`;
const dot = (cx: number, cy: number, r: number, fill: string) => n`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
const line = (d: string, color: string, width: number) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${round(width)}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Nét cong dày có viền: đuôi, sừng. */
const thick = (d: string, color: string, width: number) => line(d, INK, width + 6) + line(d, color, width);

function cube(x: number, y: number, s: number, cells: number, { front, top, side }: Colors, width = cells > 4 ? 2 : 3) {
  const depth = s * DEPTH;
  const cell = s / cells;
  const step = depth / cells;
  let out = "";
  for (let i = 0; i < cells; i += 1)
    for (let j = 0; j < cells; j += 1)
      out += n`<rect x="${x + i * cell}" y="${y + j * cell}" width="${cell}" height="${cell}" rx="${cell * 0.14}" fill="${front}" stroke="${INK}" stroke-width="${width}"/>`;
  for (let i = 0; i < cells; i += 1)
    for (let k = 0; k < cells; k += 1) {
      const tx = x + i * cell + k * step;
      const ty = y - k * step;
      const sx = x + s + k * step;
      const sy = y + i * cell - k * step;
      out += shape([[tx, ty], [tx + cell, ty], [tx + cell + step, ty - step], [tx + step, ty - step]], top, width);
      out += shape([[sx, sy], [sx + step, sy - step], [sx + step, sy + cell - step], [sx, sy + cell]], side, width);
    }
  return out;
}

function legs({ x, s }: Body, color: string, hoof: string, back: boolean) {
  const width = s * 0.17;
  const height = s * 0.31;
  const top = BASE - height - 10 - (back ? s * 0.16 : 0);
  return (back ? [0.9, 1.12] : [0.16, 0.62])
    .map(
      at =>
        n`<rect x="${x + s * at}" y="${top}" width="${width}" height="${height}" fill="${color}" stroke="${INK}" stroke-width="3"/>` +
        n`<rect x="${x + s * at - 2}" y="${top + height + 2}" width="${width + 4}" height="${s * 0.09}" rx="3" fill="${hoof}" stroke="${INK}" stroke-width="3"/>`,
    )
    .join("");
}

const fourLegs = (body: Body, side: string, front: string, hoof: string) =>
  legs(body, body.c(side), body.c(hoof), true) + legs(body, body.c(front), body.c(hoof), false);

function eyes(cx: number, cy: number, s: number, sleeping: boolean) {
  const r = s * 0.12;
  let out = "";
  for (const at of [-0.21, 0.21]) {
    const ex = cx + s * at;
    out += n`<circle cx="${ex}" cy="${cy}" r="${r}" fill="#ffffff" stroke="${INK}" stroke-width="3"/>`;
    out += sleeping
      ? line(n`M ${ex - r * 0.65} ${cy} q ${r * 0.65} ${r * 0.6} ${r * 1.3} 0`, INK, 3.5)
      : dot(ex, cy + r * 0.12, r * 0.58, INK) + dot(ex + r * 0.22, cy - r * 0.12, r * 0.22, "#ffffff");
  }
  for (const at of [-0.37, 0.37])
    out += n`<ellipse cx="${cx + s * at}" cy="${cy + s * 0.17}" rx="${s * 0.07}" ry="${s * 0.04}" fill="#f08a80" opacity="0.85"/>`;
  return out;
}

/** Miệng: cười há khi lớn nhất, chấm tròn khi ngủ. */
function mouth(cx: number, y: number, w: number, h: number, mood: Mood) {
  if (mood === "joy")
    return `<path d="${n`M ${cx - w * 0.18} ${y} q ${w * 0.18} ${h * 0.5} ${w * 0.36} 0 z`}" fill="#7a2320" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
  if (mood === "sleep") return dot(cx, y + h * 0.08, h * 0.07, INK);
  return line(n`M ${cx - w * 0.13} ${y} q ${w * 0.13} ${h * 0.24} ${w * 0.26} 0`, INK, 3);
}

function muzzle(cx: number, cy: number, w: number, h: number, fill: string, nose: string, mood: Mood) {
  return (
    oval(cx, cy, w / 2, h / 2, fill) +
    [-0.18, 0.18].map(at => n`<ellipse cx="${cx + w * at}" cy="${cy - h * 0.14}" rx="${w * 0.045}" ry="${h * 0.1}" fill="${nose}"/>`).join("") +
    mouth(cx, cy + h * 0.14, w, h, mood)
  );
}

function whiskers(cx: number, cy: number, s: number) {
  let out = "";
  for (const way of [-1, 1])
    for (const dy of [-5, 7])
      out += line(n`M ${cx + way * s * 0.27} ${cy + dy * 0.5} l ${way * s * 0.32} ${dy * 0.7}`, INK, 2.5);
  return out;
}

/** Hai tai tròn trên đỉnh khối. */
function roundEars({ x, y, s }: Body, outer: string, inner: string, r: number) {
  const d = s * DEPTH;
  return [0.06, 0.94]
    .map(at => {
      const cx = x + s * at + d * 0.4;
      const cy = y - d * 0.55 - s * r * 0.45;
      return oval(cx, cy, s * r, s * r, outer) + dot(cx, cy, s * r * 0.55, inner);
    })
    .join("");
}

/** Hai tai nhọn trên đỉnh khối. */
function pointEars({ x, y, s }: Body, outer: string, inner: string, height: number) {
  const d = s * DEPTH;
  return [0.02, 0.7]
    .map(at => {
      const bx = x + s * at + d * 0.45;
      const by = y - d * 0.45;
      return (
        shape([[bx, by], [bx + s * 0.1, by - s * height], [bx + s * 0.28, by]], outer) +
        shape([[bx + s * 0.08, by - s * 0.04], [bx + s * 0.11, by - s * height * 0.62], [bx + s * 0.2, by - s * 0.04]], inner, 2)
      );
    })
    .join("");
}

function horse(b: Body) {
  const { x, y, s, cells, mood, c } = b;
  const color = { front: c("#ec7d33"), top: c("#f0c13a"), side: c("#ae5c25") };
  const mane = c("#d8473d");
  const d = s * DEPTH;
  const tuft = s * 0.17;
  // Bờm là ba khối con chạy từ sau ra trán, mọc dần theo cỡ.
  const tufts: Point[] = [
    [x + s * 0.42 + d * 0.85 - tuft * 0.2, y - d * 0.85 - tuft - 2],
    [x + s * 0.42 + d * 0.43 - tuft * 0.2, y - d * 0.43 - tuft - 2],
    [x + s * 0.4, y - tuft * 0.55],
  ];
  return (
    thick(n`M ${x + s * 1.2} ${y + s * 0.45} q ${s * 0.42} ${-s * 0.05} ${s * 0.36} ${s * 0.55}`, mane, s * 0.14) +
    fourLegs(b, "#ae5c25", "#ec7d33", "#5a3b2a") +
    cube(x, y, s, cells, color) +
    pointEars(b, color.front, c("#f7d9b5"), 0.36) +
    tufts.slice(0, Math.min(cells, 3)).map(([mx, my]) => cube(mx, my, tuft, 1, { front: mane, top: mane, side: mane }, 2.5)).join("") +
    eyes(x + s / 2, y + s * 0.33, s, mood === "sleep") +
    muzzle(x + s / 2, y + s * 0.74, s * 0.7, s * 0.4, c("#f7d9b5"), "#7a5540", mood)
  );
}

function sideEars({ x, y, s }: Body, outer: string, inner: string) {
  return ([[x + 2, -1], [x + s - 2, 1]] as const)
    .map(([at, way]) => {
      const cx = at + way * s * 0.14;
      const cy = y + s * 0.2;
      return oval(cx, cy, s * 0.18, s * 0.08, outer, 3, way * 24) + n`<ellipse cx="${cx + way * s * 0.01}" cy="${cy}" rx="${s * 0.1}" ry="${s * 0.035}" fill="${inner}" transform="rotate(${way * 24} ${cx} ${cy})"/>`;
    })
    .join("");
}

function goat(b: Body) {
  const { x, y, s, cells, mood, c } = b;
  const color = { front: c("#ece6d8"), top: c("#fbf9f3"), side: c("#c9c0ae") };
  const d = s * DEPTH;
  const horn = Math.min(0.4, 0.2 + cells * 0.04);
  const horns = ([[0.26, -1], [0.66, 1]] as const)
    .map(([at, way]) =>
      thick(n`M ${x + s * at + d * 0.45} ${y - d * 0.45} q ${way * s * 0.02} ${-s * horn} ${way * s * horn * 0.85} ${-s * horn * 0.55}`, c("#f0c13a"), s * 0.085),
    )
    .join("");
  return (
    thick(n`M ${x + s * 1.22} ${y + s * 0.5} q ${s * 0.2} ${-s * 0.04} ${s * 0.22} ${-s * 0.2}`, color.front, s * 0.11) +
    fourLegs(b, "#b3aa98", "#cfc6b3", "#4a4038") +
    cube(x, y, s, cells, color) +
    horns +
    sideEars(b, color.front, c("#f6cfc4")) +
    eyes(x + s / 2, y + s * 0.34, s, mood === "sleep") +
    shape([[x + s * 0.4, y + s * 0.86], [x + s * 0.6, y + s * 0.86], [x + s * 0.5, y + s * (cells === 1 ? 1.04 : 1.12)]], color.top) +
    muzzle(x + s / 2, y + s * 0.7, s * 0.52, s * 0.36, c("#f6cfc4"), "#8a5a52", mood)
  );
}

function monkey(b: Body) {
  const { x, y, s, cells, mood, c } = b;
  const color = { front: c("#9c6239"), top: c("#b9804f"), side: c("#744625") };
  const skin = c("#f4d0a9");
  const cx = x + s / 2;
  const ears = ([[x - s * 0.04, -1], [x + s * 1.1, 1]] as const)
    .map(([at, way]) => oval(at, y + s * 0.3 - way * 2, s * 0.17, s * 0.17, color.front) + dot(at, y + s * 0.3 - way * 2, s * 0.095, skin))
    .join("");
  // Mảng mặt hình tim che mắt và mõm.
  const patch = `<path d="${n`M ${cx} ${y + s * 0.22} C ${cx - s * 0.16} ${y + s * 0.04} ${cx - s * 0.46} ${y + s * 0.16} ${cx - s * 0.4} ${y + s * 0.46} C ${cx - s * 0.5} ${y + s * 0.98} ${cx + s * 0.5} ${y + s * 0.98} ${cx + s * 0.4} ${y + s * 0.46} C ${cx + s * 0.46} ${y + s * 0.16} ${cx + s * 0.16} ${y + s * 0.04} ${cx} ${y + s * 0.22} Z`}" fill="${skin}" stroke="${INK}" stroke-width="3"/>`;
  return (
    thick(n`M ${x + s * 1.2} ${y + s * 0.72} c ${s * 0.4} ${s * 0.06} ${s * 0.38} ${-s * 0.62} ${s * 0.12} ${-s * 0.56} c ${-s * 0.14} ${s * 0.06} ${-s * 0.04} ${s * 0.22} ${s * 0.07} ${s * 0.14}`, color.front, s * 0.09) +
    fourLegs(b, "#744625", "#9c6239", "#f4d0a9") +
    cube(x, y, s, cells, color) +
    ears +
    patch +
    eyes(cx, y + s * 0.4, s, mood === "sleep") +
    [-0.05, 0.05].map(at => dot(cx + s * at, y + s * 0.6, s * 0.018, INK)).join("") +
    mouth(cx, y + s * 0.7, s * 0.7, s * 0.34, mood)
  );
}

function rooster(b: Body) {
  const { x, y, s, cells, mood, c } = b;
  const color = { front: c("#f4f1e8"), top: c("#fffdf7"), side: c("#cfc8b8") };
  const red = c("#d8473d");
  const beak = c("#f0a830");
  const d = s * DEPTH;
  const cx = x + s / 2;
  const tail = ([["#3f9a62", -0.42], ["#3d6fd2", -0.16], ["#d8473d", 0.1]] as const)
    .map(([feather, lift]) => thick(n`M ${x + s * 1.18} ${y + s * 0.62} q ${s * 0.36} ${s * (lift - 0.2)} ${s * 0.42} ${s * (lift + 0.12)}`, c(feather), s * 0.1))
    .join("");
  const feet = [0.28, 0.68]
    .map(at => {
      const fx = x + s * at;
      return thick(n`M ${fx} ${BASE - s * 0.34} V ${BASE - 8} M ${fx - s * 0.1} ${BASE - 2} L ${fx} ${BASE - 10} L ${fx + s * 0.1} ${BASE - 2}`, beak, s * 0.055);
    })
    .join("");
  const comb = [0, 1, 2]
    .slice(0, Math.min(cells, 3))
    .map(i => oval(cx + s * (0.02 + i * 0.1), y - d * (0.35 + i * 0.25) - s * 0.07, s * 0.09, s * (0.14 - i * 0.015), red))
    .reverse()
    .join("");
  return (
    tail +
    feet +
    cube(x, y, s, cells, color) +
    comb +
    oval(x + s * 1.14, y + s * 0.52, s * 0.11, s * 0.24, color.side, 3, -28) +
    eyes(cx, y + s * 0.34, s, mood === "sleep") +
    [-0.07, 0.07].map(at => oval(cx + s * at, y + s * 0.82, s * 0.065, s * 0.11, red)).join("") +
    shape([[cx - s * 0.17, y + s * 0.6], [cx, y + s * 0.5], [cx + s * 0.17, y + s * 0.6], [cx, y + s * 0.78]], beak) +
    (mood === "joy" ? shape([[cx - s * 0.09, y + s * 0.62], [cx + s * 0.09, y + s * 0.62], [cx, y + s * 0.7]], "#7a2320", 2) : line(n`M ${cx - s * 0.16} ${y + s * 0.6} L ${cx + s * 0.16} ${y + s * 0.6}`, INK, 2.5))
  );
}

function dog(b: Body) {
  const { x, y, s, cells, mood, c } = b;
  const color = { front: c("#e9b36a"), top: c("#f3cb8e"), side: c("#c08a45") };
  const brown = c("#8a5530");
  const cx = x + s / 2;
  const ears = ([[x + s * 0.02, 1], [x + s * 1.1, -1]] as const)
    .map(([at, way]) => oval(at, y + s * 0.24, s * 0.13, s * 0.33, brown, 3, way * 16))
    .join("");
  return (
    thick(n`M ${x + s * 1.22} ${y + s * 0.5} q ${s * 0.34} ${-s * 0.06} ${s * 0.24} ${-s * 0.42}`, color.front, s * 0.11) +
    fourLegs(b, "#c08a45", "#e9b36a", "#fdf3e0") +
    cube(x, y, s, cells, color) +
    oval(cx + s * 0.21, y + s * 0.33, s * 0.2, s * 0.19, brown) +
    ears +
    eyes(cx, y + s * 0.34, s, mood === "sleep") +
    oval(cx, y + s * 0.74, s * 0.3, s * 0.21, c("#fdf3e0")) +
    oval(cx, y + s * 0.63, s * 0.11, s * 0.075, INK) +
    (mood === "joy"
      ? oval(cx, y + s * 0.91, s * 0.08, s * 0.11, c("#f07f8c"))
      : mouth(cx, y + s * 0.8, s * 0.6, s * 0.3, mood))
  );
}

function pig(b: Body) {
  const { x, y, s, cells, mood, c } = b;
  const color = { front: c("#f6a9b4"), top: c("#fbc6ce"), side: c("#d98390") };
  const d = s * DEPTH;
  const cx = x + s / 2;
  const ears = ([[0.04, -1], [0.72, 1]] as const)
    .map(([at, way]) => {
      const bx = x + s * at + d * 0.45;
      const by = y - d * 0.45;
      return shape([[bx, by], [bx + s * (0.14 + way * 0.14), by - s * 0.27], [bx + s * 0.3, by - s * 0.02]], c("#ec8796"));
    })
    .join("");
  return (
    thick(n`M ${x + s * 1.22} ${y + s * 0.52} c ${s * 0.34} ${-s * 0.02} ${s * 0.24} ${-s * 0.34} ${s * 0.1} ${-s * 0.2} c ${-s * 0.08} ${s * 0.14} ${s * 0.12} ${s * 0.18} ${s * 0.2} ${s * 0.04}`, color.front, s * 0.065) +
    fourLegs(b, "#d98390", "#f6a9b4", "#8a4a55") +
    cube(x, y, s, cells, color) +
    ears +
    eyes(cx, y + s * 0.33, s, mood === "sleep") +
    oval(cx, y + s * 0.66, s * 0.26, s * 0.18, c("#ec8796")) +
    [-0.09, 0.09].map(at => oval(cx + s * at, y + s * 0.66, s * 0.04, s * 0.075, c("#8a4a55"), 1.5)).join("") +
    mouth(cx, y + s * 0.89, s * 0.6, s * 0.24, mood)
  );
}

function rat(b: Body) {
  const { x, y, s, cells, mood, c } = b;
  const color = { front: c("#a9aeb9"), top: c("#c6cad2"), side: c("#838894") };
  const pink = c("#f3a6b0");
  const cx = x + s / 2;
  const teeth = mood === "sleep" ? "" : [-1, 0].map(at => n`<rect x="${cx + at * s * 0.07}" y="${y + s * 0.79}" width="${s * 0.07}" height="${s * 0.11}" rx="2" fill="#ffffff" stroke="${INK}" stroke-width="2.5"/>`).join("");
  return (
    thick(n`M ${x + s * 1.2} ${y + s * 0.7} c ${s * 0.46} ${s * 0.12} ${s * 0.5} ${-s * 0.36} ${s * 0.26} ${-s * 0.52}`, pink, s * 0.055) +
    fourLegs(b, "#838894", "#a9aeb9", "#f3a6b0") +
    cube(x, y, s, cells, color) +
    roundEars(b, color.front, pink, 0.2) +
    eyes(cx, y + s * 0.36, s, mood === "sleep") +
    teeth +
    oval(cx, y + s * 0.68, s * 0.23, s * 0.14, c("#e4e6ea")) +
    oval(cx, y + s * 0.59, s * 0.075, s * 0.055, pink) +
    whiskers(cx, y + s * 0.67, s) +
    mouth(cx, y + s * 0.7, s * 0.5, s * 0.2, mood === "joy" ? "calm" : mood)
  );
}

function buffalo(b: Body) {
  const { x, y, s, cells, mood, c } = b;
  const color = { front: c("#767d8c"), top: c("#939aa8"), side: c("#575d6a") };
  const d = s * DEPTH;
  const cx = x + s / 2;
  const reach = Math.min(0.42, 0.27 + cells * 0.03);
  const horns = ([[0.14, -1], [0.86, 1]] as const)
    .map(([at, way]) =>
      thick(n`M ${x + s * at + d * 0.45} ${y - d * 0.45} q ${way * s * reach} ${s * 0.02} ${way * s * reach * 0.82} ${-s * reach * 0.82}`, c("#e6dcc2"), s * 0.1),
    )
    .join("");
  return (
    thick(n`M ${x + s * 1.22} ${y + s * 0.45} q ${s * 0.24} ${s * 0.06} ${s * 0.22} ${s * 0.5}`, color.front, s * 0.07) +
    oval(x + s * 1.44, y + s * 0.98, s * 0.06, s * 0.09, INK) +
    fourLegs(b, "#575d6a", "#767d8c", "#33363d") +
    cube(x, y, s, cells, color) +
    horns +
    sideEars(b, color.front, c("#c9a9a4")) +
    eyes(cx, y + s * 0.33, s, mood === "sleep") +
    muzzle(cx, y + s * 0.74, s * 0.74, s * 0.4, c("#cdbcb0"), "#5b4a44", mood) +
    line(n`M ${cx - s * 0.08} ${y + s * 0.68} a ${s * 0.08} ${s * 0.08} 0 0 0 ${s * 0.16} 0`, "#e0a92e", 4)
  );
}

function tiger(b: Body) {
  const { x, y, s, cells, mood, c } = b;
  const color = { front: c("#f29a2e"), top: c("#f8b654"), side: c("#c4741a") };
  const cx = x + s / 2;
  const tail = n`M ${x + s * 1.2} ${y + s * 0.7} q ${s * 0.42} ${s * 0.04} ${s * 0.34} ${-s * 0.5}`;
  const stripe = (d: string) => line(d, INK, s * 0.05);
  return (
    thick(tail, color.front, s * 0.11) +
    `<path d="${tail}" fill="none" stroke="${INK}" stroke-width="${round(s * 0.11)}" stroke-dasharray="${round(s * 0.06)} ${round(s * 0.13)}"/>` +
    fourLegs(b, "#c4741a", "#f29a2e", "#fdf3e0") +
    cube(x, y, s, cells, color) +
    roundEars(b, color.front, c("#fdf3e0"), 0.14) +
    [-0.13, 0, 0.13].map(at => stripe(n`M ${cx + s * at} ${y + s * 0.02} L ${cx + s * at * 0.8} ${y + s * (at === 0 ? 0.2 : 0.14)}`)).join("") +
    [0.46, 0.62].map(at => stripe(n`M ${x + 2} ${y + s * at} l ${s * 0.13} ${s * 0.03}`) + stripe(n`M ${x + s - 2} ${y + s * at} l ${-s * 0.13} ${s * 0.03}`)).join("") +
    eyes(cx, y + s * 0.36, s, mood === "sleep") +
    oval(cx, y + s * 0.73, s * 0.27, s * 0.19, c("#fdf3e0")) +
    shape([[cx - s * 0.08, y + s * 0.62], [cx + s * 0.08, y + s * 0.62], [cx, y + s * 0.7]], c("#d8605f"), 2.5) +
    whiskers(cx, y + s * 0.72, s) +
    mouth(cx, y + s * 0.76, s * 0.55, s * 0.28, mood)
  );
}

function cat(b: Body) {
  const { x, y, s, cells, mood, c } = b;
  // Mèo tam thể: nền trắng, hai mảng vá.
  const color = { front: c("#f6f2ea"), top: c("#fffdf7"), side: c("#cdc6b8") };
  const orange = c("#ec8a3c");
  const dark = c("#5b534d");
  const cx = x + s / 2;
  return (
    thick(n`M ${x + s * 1.2} ${y + s * 0.8} q ${s * 0.44} ${s * 0.02} ${s * 0.34} ${-s * 0.6}`, orange, s * 0.12) +
    fourLegs(b, "#cdc6b8", "#f6f2ea", "#f3a6b0") +
    cube(x, y, s, cells, color) +
    `<path d="${n`M ${x + 2} ${y + 2} h ${s * 0.42} q ${-s * 0.02} ${s * 0.34} ${-s * 0.42} ${s * 0.4} z`}" fill="${orange}"/>` +
    `<path d="${n`M ${x + s - 2} ${y + 2} h ${-s * 0.34} q ${s * 0.04} ${s * 0.28} ${s * 0.34} ${s * 0.3} z`}" fill="${dark}"/>` +
    pointEars(b, color.front, c("#f3a6b0"), 0.34) +
    eyes(cx, y + s * 0.38, s, mood === "sleep") +
    shape([[cx - s * 0.06, y + s * 0.61], [cx + s * 0.06, y + s * 0.61], [cx, y + s * 0.68]], c("#f07f8c"), 2.5) +
    whiskers(cx, y + s * 0.68, s) +
    mouth(cx, y + s * 0.74, s * 0.55, s * 0.28, mood)
  );
}

function dragon(b: Body) {
  const { x, y, s, cells, mood, c } = b;
  const color = { front: c("#3f9a62"), top: c("#62b983"), side: c("#2c7348") };
  const red = c("#d8473d");
  const gold = c("#f0c13a");
  const d = s * DEPTH;
  const cx = x + s / 2;
  const wing = (px: number, py: number, way: number) =>
    shape([[px, py], [px + way * s * 0.36, py - s * 0.36], [px + way * s * 0.33, py - s * 0.08], [px + way * s * 0.42, py + s * 0.04], [px + way * s * 0.22, py + s * 0.08], [px + way * s * 0.2, py + s * 0.2], [px, py + s * 0.14]], red);
  const horns = ([[0.24, -1], [0.7, 1]] as const)
    .map(([at, way]) => {
      const bx = x + s * at + d * 0.45;
      const by = y - d * 0.45;
      return thick(n`M ${bx} ${by} q ${way * s * 0.02} ${-s * 0.24} ${way * s * 0.14} ${-s * 0.34} M ${bx + way * s * 0.03} ${by - s * 0.18} l ${-way * s * 0.1} ${-s * 0.1}`, gold, s * 0.055);
    })
    .join("");
  const spikes = [0, 1, 2]
    .slice(0, Math.min(cells, 3))
    .map(i => {
      const px = cx + s * 0.04 + d * (0.75 - i * 0.3);
      const py = y - d * (0.75 - i * 0.3);
      return shape([[px - s * 0.08, py], [px, py - s * 0.17], [px + s * 0.08, py]], red, 2.5);
    })
    .join("");
  const tail = n`M ${x + s * 1.2} ${y + s * 0.74} q ${s * 0.44} ${s * 0.12} ${s * 0.36} ${-s * 0.34}`;
  return (
    (cells > 1 ? wing(x + s * 1.14, y + s * 0.2, 1) + wing(x + 3, y + s * 0.3, -1) : "") +
    thick(tail, color.front, s * 0.1) +
    shape([[x + s * 1.46, y + s * 0.42], [x + s * 1.58, y + s * 0.22], [x + s * 1.66, y + s * 0.46]], red, 2.5) +
    fourLegs(b, "#2c7348", "#3f9a62", "#f0c13a") +
    cube(x, y, s, cells, color) +
    horns +
    spikes +
    eyes(cx, y + s * 0.32, s, mood === "sleep") +
    muzzle(cx, y + s * 0.73, s * 0.72, s * 0.4, c("#bfe3b4"), "#2c5a3a", mood) +
    ([-1, 1] as const).map(way => thick(n`M ${cx + way * s * 0.33} ${y + s * 0.7} q ${way * s * 0.3} ${-s * 0.04} ${way * s * 0.34} ${s * 0.22}`, gold, s * 0.03)).join("")
  );
}

/** Đầu rắn nhỏ hơn thân và nằm cao trên các vòng cuộn. */
function snakeHead(x: number, s: number) {
  const head = s * 0.88;
  return { head, hx: x + s * 0.04, hy: BASE - head - s * 0.47 };
}

function snake({ x, y, s, cells, mood, c }: Body) {
  const green = { front: c("#57a83f"), top: c("#7cc466"), side: c("#3d7d2b") };
  const yellow = { front: c("#f0c13a"), top: c("#f7d672"), side: c("#c2961f") };
  const { head, hx, hy } = snakeHead(x, s);
  const cx = hx + head / 2;
  /** Một vòng cuộn là hàng khối dẹt. */
  const coil = (left: number, top: number, count: number, size: number) =>
    Array.from({ length: count }, (_, i) => i)
      .map(i => cube(left + i * size, top, size, 1, (i + count) % 2 ? green : yellow, 2.5))
      .join("");
  const big = s * 0.27;
  const mid = s * 0.24;
  const tongue =
    mood === "sleep"
      ? ""
      : line(n`M ${cx} ${hy + head * 0.82} v ${head * 0.17} l ${-head * 0.08} ${head * 0.09} M ${cx} ${hy + head * 0.99} l ${head * 0.08} ${head * 0.09}`, c("#d8473d"), 4);
  return (
    thick(n`M ${x + s * 1.3} ${BASE - s * 0.12} q ${s * 0.36} ${s * 0.02} ${s * 0.28} ${-s * (0.2 + Math.min(cells, 3) * 0.08)}`, green.front, s * 0.08) +
    coil(x + s * 0.06, BASE - big - mid, 4, mid) +
    coil(x - s * 0.08, BASE - big, 5, big) +
    cube(hx, hy, head, cells, green) +
    eyes(cx, hy + head * 0.34, head, mood === "sleep") +
    oval(cx, hy + head * 0.72, head * 0.3, head * 0.17, c("#d6ecaa")) +
    [-0.1, 0.1].map(at => dot(cx + head * at, hy + head * 0.66, head * 0.022, "#3d5a1f")).join("") +
    mouth(cx, hy + head * 0.76, head * 0.6, head * 0.28, mood) +
    tongue
  );
}

const ANIMALS: Record<MascotAnimal, (body: Body) => string> = {
  horse, goat, monkey, rooster, dog, pig, rat, buffalo, tiger, cat, dragon, snake,
};

/** Độ cao mắt trên khối đầu của từng con, để kính nằm đúng chỗ. */
const EYE_LINE: Record<MascotAnimal, number> = {
  horse: 0.33, goat: 0.34, monkey: 0.4, rooster: 0.34, dog: 0.34, pig: 0.33,
  rat: 0.36, buffalo: 0.33, tiger: 0.36, cat: 0.38, dragon: 0.32, snake: 0.34,
};

function headOf(animal: MascotAnimal, x: number, y: number, s: number, c: Head["c"]): Head {
  if (animal !== "snake") return { x, y, h: s, eye: EYE_LINE[animal], c };
  const { head, hx, hy } = snakeHead(x, s);
  return { x: hx, y: hy, h: head, eye: EYE_LINE.snake, c };
}

export function mascotSvg(animal: MascotAnimal, cells: MascotSize, sleeping: boolean, worn?: Worn): string {
  const s = WIDTH[cells];
  const x = CENTER - s / 2 - s * 0.12;
  const y = BASE - s - s * 0.3 - 10;
  const mood: Mood = sleeping ? "sleep" : cells >= 3 ? "joy" : "calm";
  const c = sleeping ? fade : (color: string) => color;
  let out = ANIMALS[animal]({ x, y, s, cells, mood, c });
  if (worn) out += wardrobeSvg(worn, headOf(animal, x, y, s, c));
  if (sleeping)
    out += `<g fill="#6b7a99" font-weight="bold">${[0, 1, 2]
      .map(i => n`<text x="${x + s * 1.2 + i * 18}" y="${y + 12 - i * 18}" font-size="${18 + i * 6}">z</text>`)
      .join("")}</g>`;
  return out;
}
