import { Check } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

export type SolverWizardStep = "choose" | "input" | "follow";

const STEPS: ReadonlyArray<{ id: SolverWizardStep; labelKey: string }> = [
  { id: "choose", labelKey: "solverWizard.step.choose" },
  { id: "input", labelKey: "solverWizard.step.input" },
  { id: "follow", labelKey: "solverWizard.step.follow" },
];

export function SolverWizardStepper({
  step,
  canFollow,
  onStepChange,
}: {
  step: SolverWizardStep;
  /** Chỉ được quay lại bước Làm theo khi đã có lời giải. */
  canFollow: boolean;
  onStepChange: (step: SolverWizardStep) => void;
}) {
  const { t } = useLanguage();
  const current = STEPS.findIndex(item => item.id === step);
  return (
    // Khung hẹp so với cỡ chữ (chữ phóng to): tên bước hiện tại xuống hàng riêng, không tràn hai mép.
    <nav aria-label={t("solverWizard.nav")} className="@container w-full">
      <ol className="m-0 flex list-none flex-wrap items-center justify-center gap-2 p-0">
        {STEPS.map((item, index) => {
          const done = index < current;
          const active = index === current;
          const reachable = index <= current || (item.id === "follow" && canFollow);
          return (
            <li key={item.id} className={cn(active && "@max-[17rem]:order-last @max-[17rem]:flex @max-[17rem]:basis-full @max-[17rem]:justify-center")}>
              <button
                type="button"
                disabled={!reachable || active}
                aria-current={active ? "step" : undefined}
                onClick={() => onStepChange(item.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full py-1.5 pr-4 pl-1.5 max-sm:py-1 max-sm:pl-1 text-sm font-medium transition-colors focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-default",
                  active ? "bg-primary-soft text-ink" : "bg-surface-2 text-muted",
                  reachable && !active && "hover:bg-surface-3 hover:text-ink",
                  // Điện thoại: chỉ bước hiện tại hiện chữ, các bước khác chỉ còn số cho gọn một hàng.
                  !active && "max-sm:pr-1"
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-7 place-items-center rounded-full text-xs font-semibold",
                    active
                      ? "bg-ink text-canvas"
                      : done
                        ? "bg-success text-on-success"
                        : "bg-surface-3 text-ink"
                  )}
                >
                  {done ? <Check className="text-sm" aria-hidden="true" /> : index + 1}
                </span>
                <span className={cn(!active && "max-sm:sr-only")}>{t(item.labelKey)}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
