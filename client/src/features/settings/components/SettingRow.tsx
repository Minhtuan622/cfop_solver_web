import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SettingRow({
  label,
  help,
  htmlFor,
  children,
  className,
}: {
  label: ReactNode;
  help?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  const Label = htmlFor ? "label" : "p";
  return (
    <div className="@container">
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 sm:gap-6",
        className
      )}
    >
      <div className="min-w-0 flex-1 basis-24">
        <Label
          {...(htmlFor ? { htmlFor } : {})}
          className="mb-0 block text-sm font-medium text-ink"
        >
          {label}
        </Label>
        {help ? <p className="mb-0 mt-0.5 text-xs leading-relaxed text-muted max-sm:hidden">{help}</p> : null}
      </div>
      <div className="max-w-full shrink-0 @min-[26rem]:max-w-[60%]">{children}</div>
    </div>
    </div>
  );
}
