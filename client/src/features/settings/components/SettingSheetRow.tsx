import { useState, type ReactNode, type Ref } from "react";
import { Check, ChevronRight } from "@/components/ui/Icon";
import { OptionsSheet } from "@/components/common/OptionsSheet";
import { cn } from "@/lib/utils";

/** Phần nút của hàng cài đặt: tên bên trái, giá trị hiện tại bên phải. */
export function SettingSheetButton({ label, value, onClick, ref }: { label: string; value?: ReactNode; onClick: () => void; ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      ref={ref}
      type="button"
      aria-haspopup="dialog"
      onClick={onClick}
      className="flex min-h-12 w-full items-center gap-3 rounded-panel bg-surface-2 px-3.5 py-2.5 text-left transition-colors hover:bg-surface-3 focus-visible:ring-4 focus-visible:ring-primary/20"
    >
      {/* Không đủ chỗ (chữ lớn, giá trị dài) thì giá trị xuống dòng, không bị cắt. */}
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3">
        <span className="text-sm font-medium text-ink">{label}</span>
        {value ? <span className="flex min-w-0 items-center gap-2 text-sm text-muted">{value}</span> : null}
      </span>
      <ChevronRight className="shrink-0 text-base text-muted" aria-hidden="true" />
    </button>
  );
}

/**
 * Hàng cài đặt của điện thoại: tên bên trái, giá trị hiện tại bên phải. Chạm mở bảng trượt chứa
 * phần chỉnh và mô tả dài, nên trang không phải xếp sẵn mọi điều khiển.
 */
export function SettingSheetRow({
  label,
  value,
  help,
  children,
}: {
  label: string;
  value?: ReactNode;
  help?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SettingSheetButton label={label} value={value} onClick={() => setOpen(true)} />
      <OptionsSheet open={open} onOpenChange={setOpen} title={label}>
        {help ? <p className="m-0 px-1 text-sm leading-relaxed text-muted">{help}</p> : null}
        {children(() => setOpen(false))}
      </OptionsSheet>
    </>
  );
}

export type SettingChoice<T extends string> = { value: T; label: string; swatch?: string };

/** Hàng cài đặt chọn một trong nhiều: bảng trượt liệt kê lựa chọn, chạm là chọn và đóng. */
export function SettingChoiceRow<T extends string>({
  label,
  help,
  value,
  options,
  onChange,
}: {
  label: string;
  help?: string;
  value: T;
  options: readonly SettingChoice<T>[];
  onChange: (next: T) => void;
}) {
  const current = options.find(option => option.value === value);
  return (
    <SettingSheetRow
      label={label}
      help={help}
      value={
        <>
          {current?.swatch ? <span className="size-4 shrink-0 rounded-full" style={{ backgroundColor: current.swatch }} aria-hidden="true" /> : null}
          <span>{current?.label}</span>
        </>
      }
    >
      {close => (
        <div role="radiogroup" aria-label={label} className="flex flex-col gap-2">
          {options.map(option => {
            const active = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  onChange(option.value);
                  close();
                }}
                className={cn(
                  "flex min-h-12 w-full items-center gap-3 rounded-panel px-3.5 py-2.5 text-left text-sm transition-colors focus-visible:ring-4 focus-visible:ring-primary/20",
                  active ? "bg-primary-soft font-semibold text-primary" : "bg-surface-2 text-ink hover:bg-surface-3"
                )}
              >
                {option.swatch ? <span className="size-5 shrink-0 rounded-full" style={{ backgroundColor: option.swatch }} aria-hidden="true" /> : null}
                <span className="min-w-0 flex-1">{option.label}</span>
                {active ? <Check className="shrink-0 text-base" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      )}
    </SettingSheetRow>
  );
}
