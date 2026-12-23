/**
 * Công thức trong bộ Sarah viết theo ký hiệu Sarah: R là góc trên trước phải, F là góc trên trước trái.
 * Mô hình 3D và đồng hồ đọc ký hiệu của cubing.js (cũng là của scramble WCA), nên cần đổi trước khi đưa vào.
 */
export function toPlayerSkewb(algorithm: string): string {
  return algorithm.replace(/([RF])(2?'?)/g, (_, face: string, suffix: string) =>
    face === "R" ? `F${suffix}` : `y' F${suffix} y`,
  );
}
