import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { DEFAULT_SESSION_ID, type SolveSession } from "@/lib/solveSessions";
import { timerEventLabel } from "@/lib/timerEvents";

/** Chuyển các lượt đang chọn sang một phiên. Phiên thuộc một loại Rubik nên chỉ lượt cùng loại được chuyển. */
export function BulkSessionDialog({
  open,
  count,
  sessions,
  onClose,
  onConfirm,
}: {
  open: boolean;
  count: number;
  sessions: readonly SolveSession[];
  onClose: () => void;
  onConfirm: (sessionId: string) => void;
}) {
  const { t, language } = useLanguage();
  const choose = (id: string) => {
    onConfirm(id);
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={next => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("history.bulkSession.title")}</DialogTitle>
          <DialogDescription>{t("history.bulkSession.detail", { count })}</DialogDescription>
        </DialogHeader>
        <div className="flex max-h-[45dvh] flex-col gap-2 overflow-y-auto px-4 sm:px-6">
          <p className="m-0 text-sm text-muted">{t("timer.session.transferClassification")}</p>
          <Button type="button" variant="soft" size="md" onClick={() => choose(DEFAULT_SESSION_ID)}>
            {t("history.bulkSession.default")}
          </Button>
          {sessions.map(session => (
            <Button key={session.id} type="button" variant="soft" size="md" onClick={() => choose(session.id)}>
              {session.kind === "practice" ? "◎ " : ""}{session.name} · {timerEventLabel(session.eventId, language)}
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
