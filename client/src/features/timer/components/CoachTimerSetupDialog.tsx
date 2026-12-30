import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import type { CoachTimerSetup } from "@/lib/coachTimerLink";

const actionClass = "!min-h-[48px] !transform-none !transition-none";

/** A deep link is a request, not permission to reset a pending scramble. */
export function CoachTimerSetupDialog({ setup, caseId, blocked = false, relay = false, onConfirm, onCancel }: {
  setup: CoachTimerSetup;
  caseId?: string | null;
  blocked?: boolean;
  relay?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Sheet open onOpenChange={open => { if (!open) onCancel(); }} title={t("timer.coachSetup.title")} className="!animate-none">
      <div className="flex flex-col gap-3 px-2">
        <p className="m-0 text-sm leading-relaxed text-ink">{relay
          ? t("timer.coachSetup.relay")
          : setup === "baseline" ? t("timer.coachSetup.baseline") : setup === "remeasure" ? t("timer.coachSetup.remeasure") : caseId ? t("timer.coachSetup.exactCase", { id: caseId }) : t("timer.coachSetup.practice", { phase: setup.toUpperCase() })}</p>
        <p className="m-0 text-sm text-muted">{t("timer.coachSetup.warning")}</p>
        {blocked ? <p className="m-0 text-sm text-muted" role="status">{t("timer.coachSetup.blocked")}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" className={actionClass} disabled={blocked} onClick={onConfirm}>
            {t(relay ? "timer.coachSetup.switch" : "timer.coachSetup.confirm")}
          </Button>
          <Button variant="soft" className={actionClass} onClick={onCancel}>{t("timer.coachSetup.cancel")}</Button>
        </div>
      </div>
    </Sheet>
  );
}
