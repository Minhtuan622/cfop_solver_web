/**
 * Ảnh chứng nhận (người thắng giải web trao) và ảnh vinh danh (đề cử thắng bầu chọn), 1080×1350.
 * Chỉ dựng ảnh trên máy: không gửi đi đâu.
 */
import { exportPalette } from "@/features/timer/lib/exportPalette";

const WIDTH = 1080;
const HEIGHT = 1350;
const GOLD = "#f0c13a";
const DEEP_GOLD = "#c58a2b";
/** Sáu màu mặt khối, làm dải trang trí trên và dưới. */
const STICKERS = ["#f4f1e8", "#f0c13a", "#d8473d", "#e8762d", "#3d6fd2", "#3f9a62"];

export type Certificate = {
  /** "Cubing Awards 2026" */
  title: string;
  /** "Chứng nhận" hoặc "Vinh danh" */
  heading: string;
  name: string;
  award: string;
  /** Thành tích: thời gian, số ngày, số phiếu… */
  detail: string;
  site: string;
};

function band(context: CanvasRenderingContext2D, y: number, edge: string) {
  const size = 56;
  const gap = 14;
  const count = 12;
  let x = (WIDTH - (count * size + (count - 1) * gap)) / 2;
  for (let index = 0; index < count; index += 1) {
    context.fillStyle = STICKERS[index % STICKERS.length]!;
    context.beginPath();
    context.roundRect(x, y, size, size, 12);
    context.fill();
    // Mặt trắng gần trùng màu giấy nên cần viền mới thấy.
    context.lineWidth = 4;
    context.strokeStyle = edge;
    context.stroke();
    x += size + gap;
  }
}

/** Cúp vẽ bằng đường nét, không cần tải hình. */
function trophy(context: CanvasRenderingContext2D, cx: number, top: number, ink: string) {
  context.lineWidth = 10;
  context.lineJoin = "round";
  context.strokeStyle = ink;
  for (const side of [-1, 1]) {
    context.beginPath();
    context.moveTo(cx + side * 118, top + 36);
    context.bezierCurveTo(cx + side * 230, top + 20, cx + side * 215, top + 170, cx + side * 80, top + 168);
    context.stroke();
  }
  const shape = (points: [number, number][], fill: string) => {
    context.beginPath();
    points.forEach(([x, y], index) => (index ? context.lineTo(cx + x, top + y) : context.moveTo(cx + x, top + y)));
    context.closePath();
    context.fillStyle = fill;
    context.fill();
    context.stroke();
  };
  shape([[-130, 0], [130, 0], [82, 170], [26, 208], [26, 246], [-26, 246], [-26, 208], [-82, 170]], GOLD);
  shape([[-84, 246], [84, 246], [104, 300], [-104, 300]], DEEP_GOLD);
}

export function renderCertificate(card: Certificate): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) return Promise.reject(new Error("canvas"));
  const palette = exportPalette();
  const font = (weight: number, size: number) => `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const text = (value: string, y: number, weight: number, size: number, color: string) => {
    context.font = font(weight, size);
    context.fillStyle = color;
    context.fillText(value, WIDTH / 2, y, WIDTH - 140);
  };

  context.fillStyle = palette.paper;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.textAlign = "center";
  band(context, 56, palette.rule);
  text(card.title, 218, 800, 68, palette.ink);
  text(card.heading, 292, 600, 46, palette.muted);
  trophy(context, WIDTH / 2, 356, palette.ink);
  text(card.name, 800, 800, 96, palette.ink);
  text(card.award, 912, 800, 60, palette.accentInk);
  text(card.detail, 1000, 600, 48, palette.muted);
  text(card.site, 1180, 700, 40, palette.accentInk);
  band(context, HEIGHT - 112, palette.rule);
  return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error("canvas"))), "image/png"));
}
