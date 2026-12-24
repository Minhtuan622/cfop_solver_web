/** Đọc ảnh người dùng chọn và vẽ tranh ghép, hoàn toàn bằng canvas trên máy. */
import { STICKER_HEX, cropRect, type MosaicView, type Sticker } from "./mosaic";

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

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** Cắt đúng khung đã chọn rồi thu nhỏ, mỗi ô sticker một điểm ảnh. */
export function samplePicture(
  image: HTMLImageElement,
  width: number,
  height: number,
  view: MosaicView
): Uint8ClampedArray | null {
  let source: CanvasImageSource = image;
  let { sx, sy, sw, sh } = cropRect(
    image.naturalWidth,
    image.naturalHeight,
    width,
    height,
    view
  );
  // Thu từng nấc một nửa để ảnh lớn không bị răng cưa, mất chi tiết.
  while (sw > width * 2 && sh > height * 2) {
    const half = canvasOf(Math.ceil(sw / 2), Math.ceil(sh / 2));
    const context = half.getContext("2d");
    if (!context) return null;
    context.imageSmoothingQuality = "high";
    context.drawImage(source, sx, sy, sw, sh, 0, 0, half.width, half.height);
    source = half;
    [sx, sy, sw, sh] = [0, 0, half.width, half.height];
  }
  const context = canvasOf(width, height).getContext("2d", {
    willReadFrequently: true,
  });
  if (!context) return null;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, sx, sy, sw, sh, 0, 0, width, height);
  return context.getImageData(0, 0, width, height).data;
}

/** Cạnh một khối (3 ô và khe) khi mỗi ô rộng `cell` điểm ảnh. */
const cubeSize = (cell: number) => cell * 3 + Math.floor(cell / 5);

export function mosaicCanvasSize(cubes: number, columns: number, cell: number) {
  const gap = Math.floor(cell / 5);
  return {
    width: columns * cubeSize(cell) + gap,
    height: Math.ceil(cubes / columns) * cubeSize(cell) + gap,
  };
}

export function drawMosaic(
  context: CanvasRenderingContext2D,
  cubes: readonly (readonly Sticker[])[],
  columns: number,
  cell: number
) {
  const gap = Math.floor(cell / 5);
  const inset = cell >= 20 ? 1 : 0.5;
  const { width, height } = mosaicCanvasSize(cubes.length, columns, cell);
  context.fillStyle = "#1b1b1b";
  context.fillRect(0, 0, width, height);
  cubes.forEach((cells, index) => {
    const left = gap + (index % columns) * cubeSize(cell);
    const top = gap + Math.floor(index / columns) * cubeSize(cell);
    cells.forEach((color, i) => {
      context.fillStyle = STICKER_HEX[color];
      context.fillRect(
        left + (i % 3) * cell + inset,
        top + Math.floor(i / 3) * cell + inset,
        cell - 2 * inset,
        cell - 2 * inset
      );
    });
  });
}

/** Ảnh cả tấm tranh, có đánh số khối để vừa xếp vừa dò. */
export function mosaicImage(
  cubes: readonly (readonly Sticker[])[],
  columns: number
): Promise<Blob | null> {
  const rows = Math.ceil(cubes.length / columns);
  // Canvas trên iPhone chỉ được khoảng 16 triệu điểm ảnh, tranh càng nhiều khối thì ô càng nhỏ.
  const cell = Math.max(
    8,
    Math.min(
      40,
      Math.floor(Math.sqrt(16_000_000 / ((columns + 0.1) * (rows + 0.1))) / 3.2)
    )
  );
  const gap = Math.floor(cell / 5);
  const size = mosaicCanvasSize(cubes.length, columns, cell);
  const canvas = canvasOf(size.width, size.height);
  const context = canvas.getContext("2d");
  if (!context) return Promise.resolve(null);
  drawMosaic(context, cubes, columns, cell);
  const font = Math.max(9, Math.round(cell / 2));
  context.font = `700 ${font}px system-ui, sans-serif`;
  context.textBaseline = "top";
  cubes.forEach((_, index) => {
    const left = gap + (index % columns) * cubeSize(cell);
    const top = gap + Math.floor(index / columns) * cubeSize(cell);
    const label = String(index + 1);
    context.fillStyle = "#1b1b1b";
    context.fillRect(
      left + 1,
      top + 1,
      context.measureText(label).width + 4,
      font + 3
    );
    context.fillStyle = "#ffffff";
    context.fillText(label, left + 3, top + 3);
  });
  return new Promise(resolve => canvas.toBlob(resolve, "image/png"));
}
