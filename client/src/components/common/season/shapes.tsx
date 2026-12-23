/** Hình dùng chung cho nhiều mùa. */
export function starPoints(cx: number, cy: number, outer: number, inner = outer * 0.382): string {
  return Array.from({ length: 10 }, (_, index) => {
    const radius = index % 2 ? inner : outer;
    const angle = (index * Math.PI) / 5;
    return `${(cx + radius * Math.sin(angle)).toFixed(1)},${(cy - radius * Math.cos(angle)).toFixed(1)}`;
  }).join(" ");
}

/** Trái tim quanh tâm (x, y), rộng chừng 2 × size. */
export function heartPath(x: number, y: number, size: number): string {
  const s = size;
  return `M${x} ${y + s} C${x - s * 1.3} ${y + s * 0.1} ${x - s * 1.1} ${y - s} ${x - s * 0.5} ${y - s} C${x - s * 0.2} ${y - s} ${x} ${y - s * 0.75} ${x} ${y - s * 0.45} C${x} ${y - s * 0.75} ${x + s * 0.2} ${y - s} ${x + s * 0.5} ${y - s} C${x + s * 1.1} ${y - s} ${x + s * 1.3} ${y + s * 0.1} ${x} ${y + s} Z`;
}
