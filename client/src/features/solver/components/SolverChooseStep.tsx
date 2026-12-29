import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { Check, ChevronRight } from "@/components/ui/Icon";
import { useMediaQuery } from "@/lib/useMediaQuery";
import type { SolveMethod } from "../lib/solveMethods";
import { SolverDetails } from "./SolverDetails";

export type SolverOtherOption = { id: string; label: string };

const OTHER_GROUPS: ReadonlyArray<{ id: string; label?: string }> = [
  { id: "222", label: "2×2" },
  { id: "444", label: "4×4" },
  { id: "555", label: "5×5" },
  { id: "666", label: "6×6" },
  { id: "777", label: "7×7" },
  { id: "other" },
];

/**
 * Màn 1: chọn phương pháp giải. Thẻ phương pháp lấy từ `SOLVE_METHODS` (thêm phương pháp mới
 * không cần sửa màn này); khối khác và phương pháp có giao diện riêng nằm ở phần mở rộng.
 */
export function SolverChooseStep({
  methods,
  selectedId,
  recommendedId,
  onSelect,
  otherOptions,
  onPickOther,
  onContinue,
}: {
  methods: readonly SolveMethod[];
  selectedId: string;
  /** Cách giải hợp với trình độ đã chọn ở trang chủ. */
  recommendedId?: string;
  onSelect: (id: string) => void;
  otherOptions: readonly SolverOtherOption[];
  onPickOther: (id: string) => void;
  onContinue: () => void;
}) {
  const { t } = useLanguage();
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");

  // Khối khác nhiều lựa chọn (hơn 20): gom theo loại khối để dò nhanh.
  const otherGroups = OTHER_GROUPS.map(group => ({
    ...group,
    options: otherOptions.filter(option => (/^(222|444|555|666|777)/.exec(option.id)?.[1] ?? "other") === group.id),
  })).filter(group => group.options.length);
  const others = otherGroups.map(group => (
    <div key={group.id} role="group" aria-label={group.label ?? t("solverWizard.other.more")} className="mb-3 last:mb-0">
      <p className="m-0 mb-1 text-xs font-semibold text-muted">{group.label ?? t("solverWizard.other.more")}</p>
      <div className="flex flex-wrap gap-2">
        {group.options.map(option => (
          <Button key={option.id} type="button" variant="soft" size="md" onClick={() => onPickOther(option.id)}>
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  ));
  const recommended = <span className="text-xs font-semibold text-primary">{t("solverWizard.recommended")}</span>;

  // Điện thoại: mỗi phương pháp một dòng (tên + nhãn), chạm là chọn và sang bước nhập luôn.
  if (phone)
    return (
      <div className="flex flex-col gap-3">
        <div
          role="group"
          aria-label={t("solverWizard.choiceLabel")}
          className="flex flex-col gap-2"
        >
          {methods.map(method => {
            const active = selectedId === method.id;
            return (
              <button
                key={method.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onSelect(method.id);
                  onContinue();
                }}
                className={cn(
                  "flex min-h-14 w-full items-center gap-3 rounded-card px-4 py-3 text-left transition-colors focus-visible:ring-4 focus-visible:ring-primary/20",
                  active ? "bg-primary-soft" : "bg-surface hover:bg-surface-2"
                )}
              >
                {/* Nhãn và mô tả nằm dưới tên, chữ phóng to cũng không đè lên nhau. */}
                <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                  <span className="text-base font-semibold tracking-tight text-ink">{t(method.labelKey)}</span>
                  {method.badgeKey ? (
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
                        active ? "bg-ink text-canvas" : "bg-surface-2 text-muted"
                      )}
                    >
                      {t(method.badgeKey)}
                    </span>
                  ) : null}
                  <span className="line-clamp-2 text-xs text-muted">{t(method.hintKey)}</span>
                  {recommendedId === method.id ? recommended : null}
                </span>
                {active ? (
                  <Check aria-hidden="true" className="shrink-0 text-base text-primary" />
                ) : (
                  <ChevronRight aria-hidden="true" className="shrink-0 text-base text-muted" />
                )}
              </button>
            );
          })}
        </div>
        <SolverDetails summary={t("solverWizard.other.title")} className="bg-surface open:bg-surface">
          {others}
        </SolverDetails>
      </div>
    );

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 lg:max-w-none desk:gap-3">
      <div
        className="flex flex-col gap-2 lg:grid lg:grid-cols-3 lg:gap-4 desk:lg:gap-3"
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
              onClick={() => {
                onSelect(method.id);
                onContinue();
              }}
              className={cn(
                "flex flex-col gap-1.5 rounded-card p-4 text-left transition-[background-color,transform] focus-visible:ring-4 focus-visible:ring-primary/20 sm:px-6 sm:py-5 lg:min-h-52 lg:gap-3 lg:p-7 lg:hover:-translate-y-1 desk:lg:min-h-0 desk:lg:gap-2 desk:lg:p-5",
                active ? "bg-primary-soft" : "bg-surface hover:bg-surface-2"
              )}
            >
              <span className="flex flex-wrap items-center justify-between gap-2 lg:order-2">
                <span className="text-lg font-semibold tracking-tight text-ink lg:font-display lg:text-3xl lg:font-bold desk:lg:text-2xl">
                  {t(method.labelKey)}
                </span>
                {method.badgeKey ? (
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      active ? "bg-ink text-canvas" : "bg-surface-2 text-muted"
                    )}
                  >
                    {t(method.badgeKey)}
                  </span>
                ) : null}
              </span>
              <span className="text-sm text-muted max-sm:line-clamp-2 lg:order-3 lg:mt-auto">{t(method.hintKey)}</span>
              {recommendedId === method.id ? <span className="lg:order-4">{recommended}</span> : null}
            </button>
          );
        })}
      </div>

      <SolverDetails summary={t("solverWizard.other.title")} className="bg-surface open:bg-surface">
        <p className="mb-3 text-sm text-muted">{t("solverWizard.other.hint")}</p>
        {others}
      </SolverDetails>
    </div>
  );
}
