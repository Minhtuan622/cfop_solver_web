import { type ReactNode, useRef } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { keepOpenOnToast } from "./toastLayer";
import { useCloseRequest } from "@/lib/useCloseRequest";
import { cn } from "@/lib/utils";

type DialogShellProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  dialogClassName?: string;
};

export function Dialog({
  open,
  onOpenChange,
  children,
  dialogClassName,
}: DialogShellProps) {
  useCloseRequest(open, () => onOpenChange(false));
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(open);
  if (open !== wasOpenRef.current) {
    if (open) {
      const previous = document.activeElement;
      restoreFocusRef.current =
        previous instanceof HTMLElement && previous !== document.body
          ? previous
          : null;
    }
    wasOpenRef.current = open;
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className="fixed inset-0 z-50 bg-ink/40"
          data-testid="dialog-backdrop"
        />
        <DialogPrimitive.Content
          onInteractOutside={keepOpenOnToast}
          className={cn(
            "animate-sheet-up fixed inset-x-0 bottom-kb z-50 flex max-h-[calc(92dvh-var(--kb-inset))] flex-col overflow-hidden rounded-b-none rounded-t-[1.6rem] bg-surface pb-safe sm:animate-none sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[min(88vh,56rem)] sm:w-full sm:max-w-2xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[1.6rem] sm:pb-0",
            dialogClassName
          )}
          onCloseAutoFocus={event => {
            event.preventDefault();
            const target = restoreFocusRef.current;
            if (target && document.contains(target))
              target.focus({ preventScroll: true });
          }}
        >
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function DialogContent({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
      {children}
    </div>
  );
}

export function DialogHeader({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1 px-4 py-4 sm:px-6 sm:py-5", className)}>
      {children}
    </div>
  );
}

export function DialogTitle({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <DialogPrimitive.Title
      className={cn(
        "text-lg font-semibold tracking-tight text-ink",
        className
      )}
    >
      {children}
    </DialogPrimitive.Title>
  );
}

export function DialogDescription({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <DialogPrimitive.Description
      className={cn("text-sm leading-relaxed text-muted", className)}
    >
      {children}
    </DialogPrimitive.Description>
  );
}

export function DialogFooter({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mt-auto flex flex-wrap items-center justify-end gap-2 px-4 py-3 sm:px-6 sm:py-4",
        className
      )}
    >
      {children}
    </div>
  );
}
