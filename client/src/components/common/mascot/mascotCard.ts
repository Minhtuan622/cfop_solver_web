/**
 * Ảnh khoe linh vật (1080×1350) để người chơi tự đăng. Chỉ dựng ảnh trên máy: không gửi đi đâu.
 */
import { exportPalette } from "@/features/timer/lib/exportPalette";
import { downloadUrl, shareNativeFile } from "@/lib/browserDownload";
import { isNativeApp } from "@/lib/nativeApp";
import type { MascotAnimal, MascotSize } from "@/lib/mascot";
import type { Worn } from "@/lib/wardrobe";
import { MASCOT_VIEW_BOX, mascotSvg } from "./mascotSvg";

const WIDTH = 1080;
const HEIGHT = 1350;

export type MascotCard = {
  animal: MascotAnimal;
  size: MascotSize;
  sleeping: boolean;
  worn: Worn;
  name: string;
  level: string;
  detail: string;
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

export async function renderMascotCard(card: MascotCard): Promise<Blob> {
  const [, , boxWidth, boxHeight] = MASCOT_VIEW_BOX.split(" ").map(Number) as [number, number, number, number];
  const artWidth = 760;
  const artHeight = (artWidth * boxHeight) / boxWidth;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${artWidth}" height="${artHeight}" viewBox="${MASCOT_VIEW_BOX}">${mascotSvg(card.animal, card.size, card.sleeping, card.worn)}</svg>`;
  const art = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  const palette = exportPalette();
  const font = (weight: number, size: number) => `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  context.fillStyle = palette.paper;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.textAlign = "center";
  context.fillStyle = palette.ink;
  context.font = font(800, 92);
  context.fillText(card.name, WIDTH / 2, 170, WIDTH - 120);
  context.drawImage(art, (WIDTH - artWidth) / 2, 220, artWidth, artHeight);
  context.font = font(800, 128);
  context.fillText(card.level, WIDTH / 2, 1090, WIDTH - 120);
  context.fillStyle = palette.muted;
  context.font = font(600, 44);
  context.fillText(card.detail, WIDTH / 2, 1180, WIDTH - 120);
  context.fillStyle = palette.accentInk;
  context.font = font(700, 40);
  context.fillText(card.site, WIDTH / 2, 1285, WIDTH - 120);
  return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error("canvas"))), "image/png"));
}

/**
 * Điện thoại: mở bảng chia sẻ của máy kèm ảnh. Máy tính (hoặc trình duyệt không chia sẻ được file): tải ảnh về.
 */
export async function sendMascotCard(file: File): Promise<"shared" | "saved"> {
  // Trong app, bảng chia sẻ cũng là chỗ lưu; lỗi thì nơi đó đã báo nên không báo "đã lưu".
  if (isNativeApp()) {
    await shareNativeFile(file.name, file);
    return "shared";
  }
  const data = { files: [file] };
  if (window.matchMedia?.("(pointer: coarse)").matches && typeof navigator.share === "function" && navigator.canShare?.(data)) {
    try {
      await navigator.share(data);
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "shared";
    }
  }
  const url = URL.createObjectURL(file);
  downloadUrl(file.name, url);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "saved";
}
