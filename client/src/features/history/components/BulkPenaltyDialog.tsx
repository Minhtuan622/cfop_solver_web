import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import type { SolvePenalty } from "@/lib/solveHistory";

const PENALTIES: readonly SolvePenalty[] = ["none", "+2", "DNF"];

/** Đặt OK, +2 hoặc DNF cho các lượt đang chọn. */
export function BulkPenaltyDialog({
  open,
  count,
  onClose,
  onConfirm,
}: {
  open: boolean;
  count: number;
  onClose: () => void;
  onConfirm: (penalty: SolvePenalty) => void;
}) {
  const { t } = useLanguage();
  return (
    <Dialog open={open} onOpenChange={next => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("history.bulkPenalty.title")}</DialogTitle>
          <DialogDescription>{t("history.bulkPenalty.detail", { count })}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-2 px-4 sm:px-6">
          {PENALTIES.map(penalty => (
            <Button
              key={penalty}
              type="button"
              variant="soft"
              size="md"
              onClick={() => {
                onConfirm(penalty);
                onClose();
              }}
            >
              {penalty === "none" ? "OK" : penalty}
            </Button>
          ))}
        </div>
        <DialogFooter>
          <Button type="button" variant="secondary" size="md" onClick={onClose}>
            {t("common.cancel")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
