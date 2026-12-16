import {
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./Button";
import { Spinner } from "./Spinner";

export type IconButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "aria-label" | "children"
> & {
  label: string;
  icon: ReactNode;
  title?: string;
};

export function IconButton({
  label,
  icon,
  className,
  type = "button",
  title,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={title ?? label}
      className={cn(
        "inline-grid place-items-center rounded-full transition coarse:min-h-11 coarse:min-w-11 focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...rest}
    >
      {icon}
    </button>
  );
}

export type PendingButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  pending?: boolean;
  /** Kiểu nút chung (giống `Button`); bỏ trống thì chỉ dùng `className`. */
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function PendingButton({
  pending = false,
  disabled,
  className,
  children,
  variant,
  size,
  ...rest
}: PendingButtonProps) {
  return (
    <button
      className={cn(variant || size ? buttonClass(variant, size) : "inline-flex items-center justify-center gap-2", className)}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...rest}
    >
      {pending ? (
        <Spinner />
      ) : null}
      {children}
    </button>
  );
}
