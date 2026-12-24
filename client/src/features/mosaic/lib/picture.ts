/** Đọc ảnh người dùng chọn và vẽ tranh ghép, hoàn toàn bằng canvas trên máy. */
import { STICKER_HEX, type Sticker } from "./mosaic";

export function readPicture(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (image.naturalWidth) resolve(image);
      else reject(new Error("picture"));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("picture"));
    };
    image.src = url;
  });
}

/** Cắt giữa ảnh cho đúng tỉ lệ lưới rồi thu nhỏ, mỗi ô sticker một điểm ảnh. */
export function samplePicture(image: HTMLImageElement, width: number, height: number): Uint8ClampedArray | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  const scale = Math.min(image.naturalWidth / width, image.naturalHeight / height);
  const cropWidth = width * scale;
  const cropHeight = height * scale;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, (image.naturalWidth - cropWidth) / 2, (image.naturalHeight - cropHeight) / 2, cropWidth, cropHeight, 0, 0, width, height);
  return context.getImageData(0, 0, width, height).data;
}

/** Ảnh cả tấm tranh, có đánh số khối để vừa xếp vừa dò. */
export function mosaicImage(cubes: readonly (readonly Sticker[])[], columns: number): Promise<Blob | null> {
  const cell = 40;
  const gap = 8;
  const size = cell * 3 + gap;
  const canvas = document.createElement("canvas");
  canvas.width = columns * size + gap;
  canvas.height = Math.ceil(cubes.length / columns) * size + gap;
  const context = canvas.getContext("2d");
  if (!context) return Promise.resolve(null);
  context.fillStyle = "#1b1b1b";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.font = "700 20px system-ui, sans-serif";
  cubes.forEach((cells, index) => {
    const left = gap + (index % columns) * size;
    const top = gap + Math.floor(index / columns) * size;
    cells.forEach((color, i) => {
      context.fillStyle = STICKER_HEX[color];
      context.fillRect(left + (i % 3) * cell + 1, top + Math.floor(i / 3) * cell + 1, cell - 2, cell - 2);
    });
    const label = String(index + 1);
    context.fillStyle = "#1b1b1b";
    context.fillRect(left + 2, top + 2, context.measureText(label).width + 8, 24);
    context.fillStyle = "#ffffff";
    context.fillText(label, left + 6, top + 21);
  });
  return new Promise(resolve => canvas.toBlob(resolve, "image/png"));
}
