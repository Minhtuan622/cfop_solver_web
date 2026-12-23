import { IconButton } from "@/components/ui/StudioUI";
import { Button } from "@/components/ui/Button";
import { Sparkles } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { useRevealOnMount } from "./GradeButtons";

/** Đạt mục tiêu ngày: báo ngay trên thẻ luyện và nói việc kế tiếp. */
export function GoalDoneNotice({ onDismiss, onFinish }: { onDismiss: () => void; onFinish?: () => void }) {
  const { t } = useLanguage();
  const ref = useRevealOnMount<HTMLDivElement>(true);
  return (
    <div ref={ref} role="status" className="mb-3 flex items-center gap-2 rounded-card bg-success-soft px-4 py-3 text-sm text-ink">
      <Sparkles className="shrink-0 text-base text-success" />
      <span className="grow">
        <strong className="block font-semibold">{t("study.goalComplete")}</strong>
        {t("study.goalNext")}
      </span>
      {onFinish ? (
        <Button type="button" variant="primary" size="sm" onClick={onFinish}>
          {t("study.goalFinish")}
        </Button>
      ) : null}
      <IconButton className="h-8 w-8 shrink-0 text-muted hover:bg-surface-3 hover:text-ink" label={t("study.dismiss")} icon={"✕"} onClick={onDismiss} />
    </div>
  );
}
