import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/Button";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "@/components/ui/Icon";
import {
  MAX_MOSAIC_ZOOM,
  cropRect,
  type MosaicView,
} from "@/features/mosaic/lib/mosaic";

/** Cạnh dài của khung xem trước, theo điểm ảnh canvas. */
const SIDE = 480;
const KEY_STEP = 16;
const NUDGES = [
  { key: "ArrowLeft", label: "mosaic.nudge.left", Icon: ArrowLeft },
  { key: "ArrowUp", label: "mosaic.nudge.up", Icon: ArrowUp },
  { key: "ArrowDown", label: "mosaic.nudge.down", Icon: ArrowDown },
  { key: "ArrowRight", label: "mosaic.nudge.right", Icon: ArrowRight },
] as const;

/** Chọn phần ảnh sẽ ghép: kéo để dời khung, thanh trượt để phóng to. */
export function MosaicFrame({
  image,
  columns,
  rows,
  view,
  onChange,
}: {
  image: HTMLImageElement;
  columns: number;
  rows: number;
  view: MosaicView;
  onChange: (next: MosaicView) => void;
}) {
  const { t } = useLanguage();
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const width = columns >= rows ? SIDE : Math.round((SIDE * columns) / rows);
  const height = columns >= rows ? Math.round((SIDE * rows) / columns) : SIDE;
  const crop = cropRect(
    image.naturalWidth,
    image.naturalHeight,
    width,
    height,
    view
  );

  useEffect(() => {
    const context = canvas?.getContext("2d");
    if (!context) return;
    context.imageSmoothingQuality = "high";
    context.clearRect(0, 0, width, height);
    context.drawImage(
      image,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      0,
      0,
      width,
      height
    );
  }, [canvas, image, width, height, crop.sx, crop.sy, crop.sw, crop.sh]);

  // Kéo ảnh sang phải thì khung đi sang trái; `shown` là bề rộng đang hiện trên màn hình.
  const move = (
    dx: number,
    dy: number,
    shownWidth: number,
    shownHeight: number
  ) => {
    const shift = (
      value: number,
      delta: number,
      size: number,
      shown: number,
      free: number
    ) =>
      free > 0
        ? Math.min(1, Math.max(0, value - (delta * size) / shown / free))
        : value;
    onChange({
      ...view,
      x: shift(view.x, dx, crop.sw, shownWidth, image.naturalWidth - crop.sw),
      y: shift(view.y, dy, crop.sh, shownHeight, image.naturalHeight - crop.sh),
    });
  };

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY };
  };
  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current) return;
    const box = event.currentTarget.getBoundingClientRect();
    move(
      event.clientX - drag.current.x,
      event.clientY - drag.current.y,
      box.width,
      box.height
    );
    drag.current = { x: event.clientX, y: event.clientY };
  };
  const nudge = (key: string) => {
    const step = {
      ArrowLeft: [KEY_STEP, 0],
      ArrowRight: [-KEY_STEP, 0],
      ArrowUp: [0, KEY_STEP],
      ArrowDown: [0, -KEY_STEP],
    }[key];
    if (step) move(step[0]!, step[1]!, width, height);
    return Boolean(step);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLCanvasElement>) => {
    if (nudge(event.key)) event.preventDefault();
  };

  return (
    <div className="flex w-full max-w-60 flex-col items-center gap-2">
      <canvas
        ref={setCanvas}
        width={width}
        height={height}
        tabIndex={0}
        role="img"
        aria-label={t("mosaic.frame")}
        className="h-auto w-full cursor-grab touch-none rounded-panel bg-surface-3 active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={onKeyDown}
      />
      {/* Chỉnh khung không cần kéo: mỗi nút dời một nấc, giống phím mũi tên. */}
      <div role="group" aria-label={t("mosaic.nudge")} className="flex gap-1">
        {NUDGES.map(({ key, label, Icon }) => (
          <Button key={key} variant="soft" size="sm" className="min-h-11 min-w-11" aria-label={t(label)} onClick={() => nudge(key)}>
            <Icon aria-hidden="true" />
          </Button>
        ))}
      </div>
      <label className="flex w-full items-center gap-3 text-sm font-medium text-ink">
        {t("mosaic.zoom")}
        <input
          type="range"
          min={1}
          max={MAX_MOSAIC_ZOOM}
          step={0.01}
          value={view.zoom}
          onChange={event =>
            onChange({ ...view, zoom: Number(event.target.value) })
          }
          className="min-w-0 flex-1 accent-[var(--color-primary)]"
        />
      </label>
      <p className="m-0 text-xs text-muted">{t("mosaic.frameHint")}</p>
    </div>
  );
}
