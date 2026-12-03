import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import type { SolveMethod } from "../lib/solveMethods";
import { SolverDetails } from "./SolverDetails";

export type SolverOtherOption = { id: string; label: string };

/**
 * Màn 1: chọn phương pháp giải. Thẻ phương pháp lấy từ `SOLVE_METHODS` (thêm phương pháp mới
 * không cần sửa màn này); khối khác và phương pháp có giao diện riêng nằm ở phần mở rộng.
 */
export function SolverChooseStep({
  methods,
  selectedId,
  onSelect,
  otherOptions,
  onPickOther,
  onContinue,
}: {
  methods: readonly SolveMethod[];
  selectedId: string;
  onSelect: (id: string) => void;
  otherOptions: readonly SolverOtherOption[];
  onPickOther: (id: string) => void;
  onContinue: () => void;
}) {
  const { t } = useLanguage();

  return (
    <div className="flex flex-col gap-4">
      <div
        className="grid grid-cols-[repeat(auto-fit,minmax(16rem,1fr))] gap-3 sm:gap-4"
        role="group"
        aria-label={t("solverWizard.choiceLabel")}
      >
        {methods.map(method => {
          const active = selectedId === method.id;
          return (
            <button
              key={method.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(method.id)}
              className={cn(
                "flex flex-col gap-2 rounded-card p-4 text-left transition-colors focus-visible:ring-4 focus-visible:ring-primary/20 sm:p-6",
                active ? "bg-primary-soft" : "bg-surface hover:bg-surface-2"
              )}
            >
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-lg font-semibold tracking-tight text-ink">
                  {t(method.labelKey)}
                </span>
                {method.badgeKey ? (
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      active ? "bg-primary text-on-primary" : "bg-surface-2 text-muted"
                    )}
                  >
                    {t(method.badgeKey)}
                  </span>
                ) : null}
              </span>
              <span className="text-sm text-muted max-sm:line-clamp-2">{t(method.hintKey)}</span>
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
