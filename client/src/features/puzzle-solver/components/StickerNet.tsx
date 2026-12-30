import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { RoundButton } from "@/components/ui/DesignSystem";
import { ChevronLeftIcon, ChevronRight, Maximize2, X } from "@/components/ui/Icon";
import { stickerColorKey } from "../lib/stickerColorName";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import {
  NAV_KEYS,
  faceViewBox,
  gridPosition,
  navSticker,
  nextSticker,
  visibleStickers,
  type NavKey,
} from "../lib/stickerNav";

export type NetSticker = {
  id: string;
  /** Mặt chứa ô trên lưới. */
  face: string;
  points: string;
  /** Màu đang tô (tên mặt) và mã màu vẽ. */
  color: string;
  fill: string;
  locked?: boolean;
};

/**
 * Lưới sticker tô được bằng chuột, cảm ứng và bàn phím: cả lưới là một điểm Tab, mũi tên đổi ô,
 * Enter/Space tô. Có chế độ phóng từng mặt cho khối nhiều ô trên màn hẹp.
 */
export function StickerNet({
  viewBox,
  stickers: drawn,
  disabled = false,
  drag = false,
  brush,
  onPaint,
  message,
  onAnnounce,
  corner,
  zoomInNet = false,
}: {
  viewBox: string;
  stickers: readonly NetSticker[];
  disabled?: boolean;
  /** Tô ngay khi ấn xuống và kéo qua nhiều ô. */
  drag?: boolean;
  /** Màu cọ đang chọn, để đọc lại ô vừa tô. */
  brush: string;
  onPaint: (id: string) => void;
  /** Câu đọc cho trình đọc màn hình (tô ô, ô khoá, hoàn tác…). */
  message: string;
  onAnnounce: (text: string) => void;
  /** Nút thao tác ở góc trên phải của lưới. */
  corner?: ReactNode;
  /** Lưới chữ thập của khối lập phương còn trống góc dưới trái để đặt nút phóng. */
  zoomInNet?: boolean;
}) {
  const { t } = useLanguage();
  const [zoom, setZoom] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const stickers = visibleStickers(drawn);
  const faces = Array.from(new Set(stickers.map(sticker => sticker.face)));
  const nav = stickers.map(sticker => navSticker(sticker.id, sticker.face, sticker.points));
  const shown = zoom ? stickers.filter(sticker => sticker.face === zoom) : stickers;
  const current =
    active && shown.some(sticker => sticker.id === active)
      ? active
      : (shown.find(sticker => !sticker.locked) ?? shown[0])?.id;

  const brushFill = drawn.find(sticker => sticker.color === brush)?.fill ?? "";

  const describe = (sticker: NetSticker) => {
    const face = nav.filter(item => item.face === sticker.face);
    const grid = gridPosition(face, sticker.id);
    // Đọc tên màu thật ("đỏ") như câu báo thừa thiếu màu, không đọc chữ cái của mặt.
    const key = stickerColorKey(sticker.fill);
    const colorName = key ? t(key).toLowerCase() : sticker.color;
    const name = grid
      ? t("otherPuzzles.state.stickerGrid", { face: sticker.face, row: grid.row, column: grid.column, color: colorName })
      : t("otherPuzzles.state.sticker", {
          face: sticker.face,
          index: face.findIndex(item => item.id === sticker.id) + 1,
          total: face.length,
          color: colorName,
        });
    return sticker.locked ? t("otherPuzzles.state.locked", { sticker: name }) : name;
  };

  const paint = (sticker: NetSticker) => {
    if (disabled) return;
    if (sticker.locked) {
      onAnnounce(describe(sticker));
      return;
    }
    onPaint(sticker.id);
    onAnnounce(t("otherPuzzles.state.painted", { sticker: describe({ ...sticker, color: brush, fill: brushFill }) }));
  };

  const focusSticker = (id: string) => {
    setActive(id);
    svg.current?.querySelector<SVGElement>(`[data-sticker="${id}"]`)?.focus();
  };

  const onKeyDown = (event: KeyboardEvent, sticker: NetSticker) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      paint(sticker);
      return;
    }
    if (!NAV_KEYS.has(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const key = event.key as NavKey;
    if (zoom && (key === "PageUp" || key === "PageDown")) {
      showFace(key === "PageDown" ? 1 : -1);
      return;
    }
    focusSticker(nextSticker(zoom ? nav.filter(item => item.face === zoom) : nav, sticker.id, key));
  };

  const showFace = (delta: number) => {
    const at = faces.indexOf(zoom ?? faces[0]!);
    setZoom(faces[(at + delta + faces.length) % faces.length]!);
    setActive(null);
  };

  const toggleZoom = () => {
    const at = stickers.find(sticker => sticker.id === active);
    setZoom(zoom ? null : (at?.face ?? faces[0]!));
  };

  const zoomButton = (
    <RoundButton
      size="sm"
      label={t(zoom ? "otherPuzzles.state.zoomOut" : "otherPuzzles.state.zoom")}
      icon={zoom ? <X /> : <Maximize2 />}
      aria-pressed={Boolean(zoom)}
      onClick={toggleZoom}
    />
  );
  const zoomBelow = !zoomInNet || zoom;

  return (
    <div>
      <div className="relative">
        <svg
          ref={svg}
          viewBox={zoom ? faceViewBox(shown.map(sticker => sticker.points)) : viewBox}
          role="group"
          aria-label={t("otherPuzzles.state.net")}
          aria-description={t("otherPuzzles.state.keys")}
          className={cn("mx-auto block max-h-96 w-full rounded-panel bg-surface-2", drag && "touch-none")}
        >
          {shown.map(sticker => {
            const paintable = !disabled && !sticker.locked;
            return (
              <polygon
                key={sticker.id}
                data-sticker={sticker.id}
                role="button"
                tabIndex={sticker.id === current ? 0 : -1}
                aria-label={describe(sticker)}
                aria-disabled={paintable ? undefined : true}
                points={sticker.points}
                fill={sticker.fill}
                strokeWidth={1.5}
                className={cn("paint-sticker stroke-canvas focus-visible:stroke-primary", paintable && "cursor-pointer")}
                onFocus={() => setActive(sticker.id)}
                onKeyDown={event => onKeyDown(event, sticker)}
                // Chế độ kéo tô ngay khi ấn; click không kèm chuột là lệnh "kích hoạt" của công cụ trợ năng.
                onClick={event => { if (!drag || event.detail === 0) paint(sticker); }}
                onPointerDown={drag ? () => paint(sticker) : undefined}
                onPointerEnter={drag ? event => { if (event.buttons === 1) paint(sticker); } : undefined}
              />
            );
          })}
        </svg>
        {corner && !zoom ? <div className="absolute right-2 top-2 flex gap-1">{corner}</div> : null}
        {zoomBelow ? null : <div className="absolute bottom-1 left-1">{zoomButton}</div>}
      </div>
      {zoomBelow ? (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {zoom ? (
            <>
              <Button type="button" variant="soft" size="md" aria-label={t("otherPuzzles.state.prevFace")} onClick={() => showFace(-1)}>
                <ChevronLeftIcon className="text-base" aria-hidden="true" />
              </Button>
              <span className="min-w-16 text-center text-sm font-semibold text-ink">{t("otherPuzzles.state.face", { face: zoom })}</span>
              <Button type="button" variant="soft" size="md" aria-label={t("otherPuzzles.state.nextFace")} onClick={() => showFace(1)}>
                <ChevronRight className="text-base" aria-hidden="true" />
              </Button>
            </>
          ) : null}
          {zoomButton}
          {/* Phóng to thì ô phủ cả góc, nên hoàn tác/làm lại xuống hàng này. */}
          {zoom ? corner : null}
        </div>
      ) : null}
      <span className="sr-only" aria-live="polite">{message}</span>
    </div>
  );
}
