import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { SolverDetails } from "./SolverDetails";

export type SolverMethodChoice = "cfop" | "fm";

export type SolverOtherOption = { id: string; label: string };

/** Màn 1: chọn dạy từng bước hay lời giải ngắn; khối và phương pháp khác nằm ở phần mở rộng. */
export function SolverChooseStep({
  choice,
  onChoiceChange,
  otherOptions,
  onPickOther,
  onContinue,
}: {
  choice: SolverMethodChoice;
  onChoiceChange: (next: SolverMethodChoice) => void;
  otherOptions: readonly SolverOtherOption[];
  onPickOther: (id: string) => void;
  onContinue: () => void;
}) {
  const { t } = useLanguage();
  const cards: ReadonlyArray<{
    id: SolverMethodChoice;
    title: string;
    badge: string;
    hint: string;
  }> = [
    {
      id: "cfop",
      title: t("solverWizard.teach.title"),
      badge: t("solverWizard.teach.badge"),
      hint: t("solverWizard.teach.hint"),
    },
    {
      id: "fm",
      title: t("solverWizard.short.title"),
      badge: t("solverWizard.short.badge"),
      hint: t("solverWizard.short.hint"),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
        role="group"
        aria-label={t("solverWizard.choiceLabel")}
      >
        {cards.map(card => {
          const active = choice === card.id;
          return (
            <button
              key={card.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChoiceChange(card.id)}
              className={cn(
                "flex flex-col gap-2 rounded-card p-5 text-left transition-colors focus-visible:ring-4 focus-visible:ring-primary/20 sm:p-6",
                active ? "bg-primary-soft" : "bg-surface hover:bg-surface-2"
              )}
            >
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-lg font-semibold tracking-tight text-ink">{card.title}</span>
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
                    active ? "bg-primary text-on-primary" : "bg-surface-2 text-muted"
                  )}
                >
                  {card.badge}
                </span>
              </span>
              <span className="text-sm text-muted">{card.hint}</span>
            </button>
          );
        })}
      </div>

      <SolverDetails summary={t("solverWizard.other.title")} className="bg-surface open:bg-surface">
        <p className="mb-3 text-sm text-muted">{t("solverWizard.other.hint")}</p>
        <div className="flex flex-wrap gap-2">
          {otherOptions.map(option => (
            <Button
              key={option.id}
              type="button"
              variant="soft"
              size="md"
              onClick={() => onPickOther(option.id)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </SolverDetails>

      <div>
        <Button type="button" variant="primary" size="lg" className="max-sm:w-full" onClick={onContinue}>
          {t("solverWizard.continue")}
        </Button>
      </div>
    </div>
  );
}
