import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronUp } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";

/**
 * Dưới lg: nút "Bảng điểm · Chat" mở bottom sheet chứa cột phải của phòng.
 * Màn dọc: thanh dính đáy, đứng hẳn phía trên thanh điều hướng. Điện thoại xoay ngang (short): màn thấp nên
 * nút nằm luôn ở hàng tiêu đề (`inlineSlot`), không tranh chỗ với thanh dưới.
 */
export function RoomSidebarSheet({
  submittedCount,
  playerCount,
  finished = false,
  inlineSlot,
  children,
}: {
  submittedCount: number;
  playerCount: number;
  /** Bảng chung cuộc đã nằm giữa trang, thanh chỉ còn chat và thành viên. */
  finished?: boolean;
  /** Chỗ trên hàng tiêu đề dành cho nút khi màn thấp. */
  inlineSlot?: HTMLElement | null;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const label = t(finished ? "rooms.sheet.labelFinished" : "rooms.sheet.label");
  return (
    <>
      {/* Chừa thêm chỗ cuối trang để nội dung cuối cuộn qua được nút dính đáy. */}
      <div aria-hidden="true" className="h-14 short:hidden lg:hidden" />
      <div
        data-kb-hide
        data-room-sheet-bar
        className="mx-safe fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 px-4 md:bottom-4 short:hidden lg:hidden [body:has([data-app-nav=bottom])_&]:bottom-[calc(5.25rem+env(safe-area-inset-bottom))] [body:has([data-app-nav=left])_&]:pl-navrail [body:has([data-app-nav=right])_&]:pr-navrail"
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("rooms.sheet.open")}
          className="flex w-full items-center justify-between gap-3 rounded-panel bg-surface-3 px-4 py-3 text-sm transition-colors hover:bg-surface-3/80 focus-visible:ring-4 focus-visible:ring-primary/20 coarse:min-h-11"
        >
          <span className="whitespace-nowrap font-semibold">{label}</span>
          <span className="ml-auto truncate tabular-nums text-muted">
            {finished ? null : t("rooms.sheet.summary", { done: submittedCount, total: playerCount })}
          </span>
          <ChevronUp className="shrink-0 text-base text-muted" aria-hidden="true" />
        </button>
      </div>
      {inlineSlot
        ? createPortal(
            // Ẩn hiện bằng khung bọc: Button đã có `inline-flex`, thêm `hidden` vào đó thì không chắc thắng.
            <div className="hidden short:max-lg:block">
              <Button
                variant="secondary"
                size="sm"
                type="button"
                className="whitespace-nowrap coarse:min-h-11"
                aria-label={t("rooms.sheet.open")}
                onClick={() => setOpen(true)}
              >
                {label}
                <ChevronUp aria-hidden="true" />
              </Button>
            </div>,
            inlineSlot
          )
        : null}
      <Sheet open={open} onOpenChange={setOpen} title={t("rooms.sheet.title")}>
        <div className="px-1 pb-2">{children}</div>
      </Sheet>
    </>
  );
}
