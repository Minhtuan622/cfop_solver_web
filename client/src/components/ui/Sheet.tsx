import type { ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";

/**
 * Bottom sheet cho thiết bị cảm ứng: trượt từ cạnh dưới, có tay nắm, tính vùng an toàn.
 * Dùng cho menu và danh sách lựa chọn thay cho popover nhỏ.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/40" data-testid="sheet-backdrop" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            "animate-sheet-up fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-[1.6rem] bg-surface pb-[env(safe-area-inset-bottom)]",
            className
          )}
        >
          <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-surface-3" aria-hidden="true" />
          <DialogPrimitive.Title className="m-0 px-5 pb-2 pt-3 text-base font-semibold tracking-tight text-ink">
            {title}
          </DialogPrimitive.Title>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
