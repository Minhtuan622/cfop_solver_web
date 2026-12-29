import { useState } from "react";
import { OptionsChoices, OptionsSheet } from "@/components/common/OptionsSheet";
import { ChevronDown } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";

/** Tên mục đang xem trong nhóm, bấm vào là mở danh sách để đổi sang mục khác. */
export function GroupSectionPicker<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (next: T) => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const current = options.find(option => option.value === value)?.label ?? "";
  return (
    <>
      <button
        type="button"
        data-page-options
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t("groups.page.switchSection", { section: current })}
        className="-ml-3 inline-flex min-h-11 max-w-full items-center gap-2 rounded-full px-3 text-left font-display text-lg font-bold text-ink transition-colors hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-primary/20"
        onClick={() => setOpen(true)}
      >
        <span className="min-w-0 break-words">{current}</span>
        <ChevronDown className="shrink-0 text-base text-muted" aria-hidden="true" />
      </button>
      <OptionsSheet open={open} onOpenChange={setOpen} title={t("groups.page.tabs")}>
        <OptionsChoices
          title={t("groups.page.tabs")}
          value={value}
          options={options}
          onChange={next => {
            onChange(next);
            setOpen(false);
          }}
        />
      </OptionsSheet>
    </>
  );
}
