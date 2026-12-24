/** Ảnh tổng kết năm (1080×1350) kèm linh vật. Chỉ dựng ảnh trên máy, không gửi đi đâu. */
import { MASCOT_VIEW_BOX, mascotSvg } from "@/components/common/mascot/mascotSvg";
import { exportPalette } from "@/features/timer/lib/exportPalette";
import type { MascotAnimal, MascotSize } from "@/lib/mascot";
import type { Worn } from "@/lib/wardrobe";

const WIDTH = 1080;
const HEIGHT = 1350;

export type RecapCard = {
  animal: MascotAnimal;
  size: MascotSize;
  worn: Worn;
  title: string;
  level: string;
  stats: readonly { label: string; value: string }[];
  site: string;
};

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("mascot image"));
    image.src = src;
  });
}

export async function renderRecapCard(card: RecapCard): Promise<Blob> {
  const [, , boxWidth, boxHeight] = MASCOT_VIEW_BOX.split(" ").map(Number) as [number, number, number, number];
  const artWidth = 460;
  const artHeight = (artWidth * boxHeight) / boxWidth;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${artWidth}" height="${artHeight}" viewBox="${MASCOT_VIEW_BOX}">${mascotSvg(card.animal, card.size, false, card.worn)}</svg>`;
  const art = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  const palette = exportPalette();
  const font = (weight: number, size: number) => `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const write = (text: string, x: number, y: number, weight: number, size: number, color: string, max: number) => {
    context.font = font(weight, size);
    context.fillStyle = color;
    context.fillText(text, x, y, max);
  };
  context.fillStyle = palette.paper;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.textAlign = "center";
  write(card.title, WIDTH / 2, 140, 800, 84, palette.ink, WIDTH - 120);
  context.drawImage(art, (WIDTH - artWidth) / 2, 180, artWidth, artHeight);
  write(card.level, WIDTH / 2, 240 + artHeight, 700, 48, palette.accentInk, WIDTH - 120);

  // Số liệu xếp hai cột, mỗi ô một nền riêng.
  const top = 300 + artHeight;
  const rows = Math.ceil(card.stats.length / 2);
  const cellHeight = Math.min(190, (HEIGHT - 110 - top) / rows);
  card.stats.forEach((stat, index) => {
    const x = 60 + (index % 2) * 495;
    const y = top + Math.floor(index / 2) * cellHeight;
    // Ô lẻ cuối cùng chiếm cả hàng cho khỏi hụt một góc.
    const width = index === card.stats.length - 1 && index % 2 === 0 ? 960 : 465;
    context.fillStyle = palette.row;
    context.fillRect(x, y, width, cellHeight - 20);
    write(stat.value, x + width / 2, y + (cellHeight - 20) * 0.55, 800, 68, palette.ink, width - 40);
    write(stat.label, x + width / 2, y + (cellHeight - 20) * 0.85, 600, 30, palette.muted, width - 40);
  });
  write(card.site, WIDTH / 2, HEIGHT - 45, 700, 36, palette.accentInk, WIDTH - 120);
  return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error("canvas"))), "image/png"));
}
