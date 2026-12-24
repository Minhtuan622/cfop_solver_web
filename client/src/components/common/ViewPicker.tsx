import { useState, type ReactNode } from "react";
import { OptionsButton } from "@/components/common/PageOptions";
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
 */
export function ViewPicker({
  groups,
  children,
  actions,
  className,
}: {
  groups: readonly ViewGroup[];
  children?: (close: () => void) => ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <div className={cn("flex w-full min-w-0 items-center justify-between gap-3", className)}>
      <p className="m-0 min-w-0 font-display text-lg font-bold text-ink">
        {groups.filter(group => headingOf(group) != null).map((group, index) => (
          <span key={group.title}>
            {index > 0 ? <span className="text-muted"> · </span> : null}
            {headingOf(group)}
          </span>
        ))}
      </p>
      <div className="flex shrink-0 items-center gap-2">
        {actions}
        <OptionsButton expanded={open} onClick={() => setOpen(true)} />
      </div>
      <OptionsSheet open={open} onOpenChange={setOpen} title={t("options.title")}>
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
