import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { stickerColorKey } from "../lib/stickerColorName";

/**
 * Hàng cọ tô màu. Đủ chỗ thì một hàng, hẹp hơn (tính theo chiều rộng khung) thì sáu màu chia 3+3.
 * Cọ đang chọn luôn có chữ mặt; chế độ tương phản cao của hệ thống hiện chữ trên mọi cọ (index.css).
 */
export function PaintPalette({
  faces,
  brush,
  onBrushChange,
  disabled = false,
  spread = false,
}: {
  faces: ReadonlyArray<{ name: string; color: string }>;
  brush: string;
  onBrushChange: (face: string) => void;
  disabled?: boolean;
  /** Điện thoại: giãn đều cả hàng. */
  spread?: boolean;
}) {
  const { t } = useLanguage();
  const six = faces.length === 6;
  return (
    <div className="@container mb-2">
      <div
        role="group"
        aria-label={t("otherPuzzles.state.palette")}
        className={cn(
          "flex flex-wrap items-center gap-2 p-1",
          six && "mx-auto grid w-fit grid-cols-3 gap-x-4 @min-[19.5rem]:flex @min-[19.5rem]:gap-x-2",
          six && spread && "@min-[19.5rem]:w-full @min-[19.5rem]:justify-between"
        )}
      >
        {faces.map(face => (
          <button
            key={face.name}
            type="button"
            aria-pressed={brush === face.name}
            aria-label={t("otherPuzzles.state.color", { face: face.name }) + (stickerColorKey(face.color) ? `, ${t(stickerColorKey(face.color)!).toLowerCase()}` : "")}
            disabled={disabled}
            onClick={() => onBrushChange(face.name)}
            className={cn(
              "paint-brush relative size-9 shrink-0 rounded-full transition focus-visible:ring-4 focus-visible:ring-primary/20",
              brush === face.name ? "ring-4 ring-primary/60" : "ring-2 ring-line"
            )}
          >
            <span aria-hidden="true" className="paint-swatch absolute inset-0 rounded-full" style={{ background: face.color }} />
            <span
              aria-hidden="true"
              className={cn(
                "paint-letter absolute inset-0 m-auto size-5 place-items-center rounded-full bg-canvas text-xs font-bold text-ink",
                brush === face.name ? "grid" : "hidden forced-colors:grid"
              )}
            >
              {face.name.slice(0, 2)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
