import {
  useEffect,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import type { Sticker } from "@/features/mosaic/lib/mosaic";
import { drawMosaic, mosaicCanvasSize } from "@/features/mosaic/lib/picture";

/**
 * Cả tấm tranh. Vẽ bằng canvas vì tranh lớn có hơn 20.000 ô; khung đánh dấu khối đang chọn là một lớp
 * SVG đè lên.
 */
export function MosaicBoard({
  cubes,
  columns,
  selected,
  label,
  onSelect,
}: {
  cubes: readonly (readonly Sticker[])[];
  columns: number;
  selected: number;
  label: string;
  onSelect: (index: number) => void;
}) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const rows = Math.ceil(cubes.length / columns);
  const cell = Math.max(8, Math.ceil(1200 / (columns * 3.2)));
  const { width, height } = mosaicCanvasSize(cubes.length, columns, cell);

  useEffect(() => {
    const context = canvas?.getContext("2d");
    if (context) drawMosaic(context, cubes, columns, cell);
  }, [canvas, cubes, columns, cell]);

  const onClick = (event: MouseEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const column = Math.min(
      columns - 1,
      Math.max(
        0,
        Math.floor(((event.clientX - box.left) / box.width) * columns)
      )
    );
    const row = Math.min(
      rows - 1,
      Math.max(0, Math.floor(((event.clientY - box.top) / box.height) * rows))
    );
    onSelect(row * columns + column);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLCanvasElement>) => {
    const step = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -columns,
      ArrowDown: columns,
    }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = selected + step;
    if (next >= 0 && next < cubes.length) onSelect(next);
  };

  return (
    <div
      className="relative shrink-0"
      style={{
        width: `min(100%, 36rem, ${(70 * width) / height}dvh)`,
        aspectRatio: `${width} / ${height}`,
      }}
    >
      <canvas
        ref={setCanvas}
        width={width}
        height={height}
        tabIndex={0}
        role="img"
        aria-label={label}
        className="block size-full cursor-pointer rounded-lg"
        onClick={onClick}
        onKeyDown={onKeyDown}
      />
      <svg
        viewBox={`0 0 ${columns} ${rows}`}
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 size-full"
        aria-hidden="true"
      >
        {/* Vạch hàng và cột đang chọn: nhìn hình là biết mình đang ở đâu, kể cả khi ô rất nhỏ. */}
        <g stroke="#ffffff" strokeWidth={1} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" fill="none">
          <rect x={0} y={Math.floor(selected / columns)} width={columns} height={1} vectorEffect="non-scaling-stroke" />
          <rect x={selected % columns} y={0} width={1} height={rows} vectorEffect="non-scaling-stroke" />
        </g>
        {["#000000", "#ffffff"].map((color, i) => (
          <rect
            key={color}
            x={selected % columns}
            y={Math.floor(selected / columns)}
            width={1}
            height={1}
            fill="none"
            stroke={color}
            strokeWidth={i ? 2 : 5}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
    </div>
  );
}
