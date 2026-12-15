import {
  forwardRef,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ElementType,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { Check, ChevronDown } from "./Icon";
import { Sheet } from "./Sheet";
import { IconButton } from "./StudioUI";

export function Surface({
  as: Tag = "section",
  className,
  children,
  ...rest
}: {
  as?: ElementType;
  className?: string;
  children: ReactNode;
  [key: string]: unknown;
}) {
  return (
    <Tag
      className={cn(
        "rounded-card bg-surface",
        className
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function IconBox({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-lg text-muted",
        className
      )}
      aria-hidden="true"
    >
      {children}
    </span>
  );
}

export function PanelHeader({
  icon,
  title,
  actions,
  className,
}: {
  icon?: ReactNode;
  title: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn("flex items-center justify-between gap-3", className)}
    >
      <div className="flex min-w-0 items-center gap-3">
        {icon ? <IconBox>{icon}</IconBox> : null}
        <h2 className="truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
          {title}
        </h2>
      </div>
      {actions}
    </header>
  );
}

export function PillBar({
  variant = "solid",
  className,
  children,
  ...rest
}: {
  variant?: "solid" | "soft";
  className?: string;
  children: ReactNode;
} & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "inline-flex flex-wrap items-center gap-1 rounded-full p-1",
        variant === "solid"
          ? "bg-surface"
          : "bg-surface-2",
        className
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export type PillOption<T extends string> = {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  ariaLabel?: string;
};

export function PillGroup<T extends string>({
  value,
  onChange,
  options,
  label,
  size = "md",
  fill = false,
  tone = "primary",
  className,
}: {
  value: T;
  onChange: (next: T) => void;
  options: PillOption<T>[];
  label?: string;
  size?: "sm" | "md";
  fill?: boolean;
  tone?: "primary" | "soft";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex flex-wrap items-center gap-1",
        fill && "w-full",
        className
      )}
      role="group"
      aria-label={label}
    >
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          aria-label={option.ariaLabel}
          className={cn(
            "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium text-muted transition hover:text-ink focus-visible:ring-4 focus-visible:ring-primary/20",
            tone === "primary"
              ? "hover:bg-surface-2 aria-pressed:bg-ink aria-pressed:text-canvas aria-pressed:hover:bg-ink"
              : "hover:bg-surface-2 aria-pressed:font-semibold aria-pressed:text-primary aria-pressed:hover:bg-transparent",
            size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm",
            fill && "flex-1"
          )}
          onClick={() => onChange(option.value)}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Điện thoại: quá ngần này lựa chọn thì thanh tab thu thành một nút, chạm mở bảng trượt để chọn. */
const PHONE_TAB_LIMIT = 3;

function PillPicker<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (next: T) => void;
  options: PillOption<T>[];
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find(option => option.value === value);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={label}
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex max-w-full items-center justify-between gap-2 rounded-full bg-surface-2 px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-3 focus-visible:ring-4 focus-visible:ring-primary/20",
          className
        )}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {current?.icon}
          {current?.label}
        </span>
        <ChevronDown className="shrink-0 text-base text-muted" aria-hidden="true" />
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={label ?? ""}>
        <div role="radiogroup" aria-label={label} className="flex flex-col gap-2 px-2 pb-2 pt-1">
          {options.map(option => {
            const active = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={option.ariaLabel}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={cn(
                  "flex min-h-12 w-full items-center gap-3 rounded-panel px-3.5 py-2.5 text-left text-sm transition-colors focus-visible:ring-4 focus-visible:ring-primary/20",
                  active
                    ? "bg-primary-soft font-semibold text-primary"
                    : "bg-surface-2 text-ink hover:bg-surface-3"
                )}
              >
                {option.icon}
                <span className="min-w-0 flex-1">{option.label}</span>
                {active ? <Check className="shrink-0 text-base" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      </Sheet>
    </>
  );
}

export function PillTabs<T extends string>({
  variant,
  className,
  phoneLimit = PHONE_TAB_LIMIT,
  ...group
}: Parameters<typeof PillGroup<T>>[0] & { variant?: "solid" | "soft"; phoneLimit?: number }) {
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  if (phone && group.options.length > phoneLimit) {
    return (
      <PillPicker
        value={group.value}
        onChange={group.onChange}
        options={group.options}
        label={group.label}
        className={className}
      />
    );
  }
  return (
    <PillBar
      variant={variant}
      className={cn(group.fill && "w-full", className)}
    >
      <PillGroup {...group} />
    </PillBar>
  );
}

export function RoundButton({
  label,
  icon,
  tone = "soft",
  size = "md",
  className,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "children"> & {
  label: string;
  icon: ReactNode;
  tone?: "soft" | "primary" | "plain";
  size?: "sm" | "md" | "lg";
}) {
  return (
    <IconButton
      label={label}
      icon={icon}
      className={cn(
        "disabled:pointer-events-none",
        tone === "soft" && "bg-surface-2 text-ink hover:bg-surface-3",
        tone === "primary" &&
          "bg-primary text-on-primary hover:bg-primary-hover",
        tone === "plain" &&
          "bg-transparent text-muted hover:bg-surface-2 hover:text-ink",
        size === "sm" && "h-9 w-9 text-base",
        size === "md" && "h-11 w-11 text-lg",
        size === "lg" && "h-14 w-14 text-2xl",
        className
      )}
      {...rest}
    />
  );
}

export const PillInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function PillInput({ className, ...rest }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        "h-11 w-full rounded-full bg-surface-2 px-5 font-mono text-sm text-ink transition placeholder:text-placeholder focus:bg-surface focus:ring-4 focus:ring-primary/15",
        className
      )}
      {...rest}
    />
  );
});

/**
 * Ô nhập một dòng nhưng tự xuống dòng và cao lên theo nội dung, để scramble dài vẫn đọc
 * hết được trên điện thoại. Enter (không Shift) gọi `onSubmit` thay vì xuống dòng.
 */
export const PillTextarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { onSubmit?: () => void }
>(function PillTextarea({ className, onSubmit, onKeyDown, value, ...rest }, forwardedRef) {
  const innerRef = useRef<HTMLTextAreaElement | null>(null);
  useLayoutEffect(() => {
    const element = innerRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={element => {
        innerRef.current = element;
        if (typeof forwardedRef === "function") forwardedRef(element);
        else if (forwardedRef) forwardedRef.current = element;
      }}
      rows={1}
      value={value}
      onKeyDown={event => {
        onKeyDown?.(event);
        if (event.defaultPrevented || !onSubmit) return;
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          onSubmit();
        }
      }}
      className={cn(
        "block min-h-11 w-full resize-none overflow-hidden rounded-panel bg-surface-2 px-5 py-3 font-mono text-sm leading-relaxed break-words text-ink transition placeholder:text-placeholder focus:bg-surface focus:ring-4 focus:ring-primary/15",
        className
      )}
      {...rest}
    />
  );
});

export function Chip({
  active,
  className,
  children,
  ...rest
}: { active?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex min-w-9 items-center justify-center rounded-lg bg-surface-2 px-2.5 py-1.5 font-mono text-sm font-semibold text-ink transition hover:bg-surface-3 aria-pressed:bg-primary aria-pressed:text-on-primary",
        className
      )}
      aria-pressed={active}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Banner({
  tone = "success",
  icon,
  className,
  children,
}: {
  tone?: "success" | "warning";
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-panel px-4 py-3 text-sm text-ink [&>svg]:mt-0.5 [&>svg]:shrink-0",
        tone === "success"
          ? "bg-success-soft [&>svg]:text-success"
          : "bg-warning-soft [&>svg]:text-warning",
        className
      )}
    >
      {icon}
      <span>{children}</span>
    </div>
  );
}
