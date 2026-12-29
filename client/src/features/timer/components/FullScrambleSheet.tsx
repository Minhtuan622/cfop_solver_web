import { PuzzleScramblePreview } from "@/components/common/PuzzleScramblePreview";
import { ScrambleMoves } from "@/components/common/ScrambleMoves";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { copyText } from "@/lib/copyText";
import { timerPreviewPuzzleId } from "@/lib/timerEvents";
import { toast } from "sonner";

/** Trọn đề đang giải và hình khối, cho lúc màn hình thấp phải cuộn đề hoặc ẩn khối xem trước. */
export function FullScrambleSheet({
  open,
  onOpenChange,
  eventId,
  scramble,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: Parameters<typeof timerPreviewPuzzleId>[0];
  scramble: string;
}) {
  const { language, t } = useLanguage();
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("timer.clock.scrambleView")}>
      <div className="min-h-0 overflow-y-auto px-5 pb-4 text-center">
        <p className="m-0 select-text break-words font-mono text-lg font-semibold text-ink">
          <ScrambleMoves scramble={scramble} />
        </p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() =>
            void copyText(scramble).then(copied =>
              copied ? toast.success(t("timer.scrambleCopied")) : toast.error(t("timer.copyFailed")),
            )
          }
        >
          {t("timer.copy")}
        </Button>
        {open && timerPreviewPuzzleId(eventId) && scramble ? (
          <div className="mx-auto mt-4 h-64 max-w-64">
            <PuzzleScramblePreview eventId={eventId} scramble={scramble} language={language} />
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}
