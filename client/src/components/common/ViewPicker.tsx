import { useState, type ReactNode } from "react";
import { OptionsButton } from "@/components/common/PageOptions";
import { ChevronDown } from "@/components/ui/Icon";
import { OptionsChoices, OptionsSheet } from "@/components/common/OptionsSheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

export type ViewGroup = {
  title: string;
  value: string;
  /** `heading`: chữ ngắn dùng trên tiêu đề khi nhãn trong bảng có thêm số liệu. */
  options: readonly { value: string; label: ReactNode; heading?: ReactNode }[];
  onChange: (next: string) => void;
};

/** Nhóm lựa chọn có kiểu chặt, đưa về dạng chung cho ViewPicker. */
export function viewGroup<T extends string>(
  title: string,
  value: T,
  options: readonly { value: T; label: ReactNode; heading?: ReactNode }[],
  onChange: (next: T) => void
): ViewGroup {
  return { title, value, options, onChange: next => onChange(next as T) };
}

function headingOf(group: ViewGroup) {
  const current = group.options.find(option => option.value === group.value);
  return current?.heading ?? current?.label;
}

/**
 * Thay cho hàng tab: tên mục đang xem làm tiêu đề, một nút Tùy chọn để đổi.
 * `children` là các mục thêm trong bảng tùy chọn; `actions` nằm cạnh nút.
 * `label` (ví dụ "Đổi mục giải"): tên mục đang xem kèm mũi tên trở thành chính nút đổi mục, thay cho nút thanh trượt,
 * để không lẫn với nút lọc hay nút bố cục trên cùng màn hình.
 */
export function ViewPicker({
  groups,
  children,
  actions,
  className,
  label,
}: {
  groups: readonly ViewGroup[];
  children?: (close: () => void) => ReactNode;
  actions?: ReactNode;
  className?: string;
  label?: string;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const current = groups.filter(group => headingOf(group) != null).map((group, index) => (
    <span key={group.title}>
      {index > 0 ? <span className="text-muted"> · </span> : null}
      {headingOf(group)}
    </span>
  ));
  return (
    <div className={cn("flex w-full min-w-0 items-center justify-between gap-3", className)}>
      <p className="m-0 min-w-0 font-display text-lg font-bold text-ink">
        {label ? (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={open}
            data-page-options
            onClick={() => setOpen(true)}
            className="-mx-3 inline-flex min-h-11 min-w-0 max-w-[calc(100%+1.5rem)] items-center gap-1.5 rounded-full px-3 text-left transition-colors hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-primary/20"
          >
            <span className="sr-only">{label}: </span>
            <span className="min-w-0">{current}</span>
            <ChevronDown className="shrink-0 text-base text-muted" aria-hidden="true" />
          </button>
        ) : (
          current
        )}
      </p>
      <div className="flex shrink-0 items-center gap-2">
        {actions}
        {label ? null : <OptionsButton expanded={open} onClick={() => setOpen(true)} />}
      </div>
      <OptionsSheet open={open} onOpenChange={setOpen} title={label ?? t("options.title")}>
        {groups.map(group => (
          <OptionsChoices
            key={group.title}
            title={group.title}
            value={group.value}
            options={group.options}
            onChange={next => {
              group.onChange(next);
              close();
            }}
          />
        ))}
        {children?.(close)}
      </OptionsSheet>
    </div>
  );
}
