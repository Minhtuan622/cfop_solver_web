import { useState, type ReactNode } from "react";
import { ChevronUp } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";

/** Dưới lg: thanh dính đáy "Bảng điểm · Chat", bấm thì mở bottom sheet chứa cột phải của phòng. */
export function RoomSidebarSheet({
  submittedCount,
  playerCount,
  finished = false,
  children,
}: {
  submittedCount: number;
  playerCount: number;
  /** Bảng chung cuộc đã nằm giữa trang, thanh chỉ còn chat và thành viên. */
  finished?: boolean;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <div data-kb-hide className="mx-safe fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 px-4 md:bottom-4 short:!bottom-2 short:right-auto short:px-2 lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("rooms.sheet.open")}
          className="flex w-full items-center justify-between gap-3 rounded-panel bg-surface-3 px-4 py-3 text-sm short:gap-1 short:px-3 transition-colors hover:bg-surface-3/80 focus-visible:ring-4 focus-visible:ring-primary/20 coarse:min-h-11"
        >
          <span className="whitespace-nowrap font-semibold">{t(finished ? "rooms.sheet.labelFinished" : "rooms.sheet.label")}</span>
          <span className="ml-auto truncate tabular-nums text-muted short:hidden">
            {finished ? null : t("rooms.sheet.summary", { done: submittedCount, total: playerCount })}
          </span>
          <ChevronUp className="shrink-0 text-base text-muted" aria-hidden="true" />
        </button>
      </div>
      <Sheet open={open} onOpenChange={setOpen} title={t("rooms.sheet.title")}>
        <div className="px-1 pb-2">{children}</div>
      </Sheet>
    </>
  );
}
