import { useRef, type ReactNode, type RefObject } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { keepOpenOnToast } from "./toastLayer";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useCloseRequest } from "@/lib/useCloseRequest";
import { destinationFocusPending } from "@/lib/focusDestination";
import { cn } from "@/lib/utils";
import { Button } from "./Button";
import { X } from "./Icon";

const PHONE_QUERY = "(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)";

/**
 * Điện thoại: bottom sheet trượt từ cạnh dưới, có tay nắm, tính vùng an toàn.
 * Tablet và desktop: modal giữa màn hình, không trượt.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  children,
  className,
  quietOpen = false,
  closeLabel,
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  className?: string;
  /** Điện thoại: không tự vào ô nhập đầu tiên, để bàn phím không bật lên che danh sách. */
  quietOpen?: boolean;
  /** Optional explicit close action, permanently visible above scrolling content. */
  closeLabel?: string;
  /** Trigger recorded by the caller, including taps which do not move focus. */
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  const phone = useMediaQuery(PHONE_QUERY);
  useCloseRequest(open, () => onOpenChange(false));
  // Bảng được mở bằng state chứ không qua Dialog.Trigger nên Radix không biết trả focus về đâu khi đóng.
  const opener = useRef<HTMLElement | null>(null);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/40" data-testid="sheet-backdrop" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onInteractOutside={keepOpenOnToast}
          onOpenAutoFocus={event => {
            opener.current = returnFocusRef?.current ?? document.activeElement as HTMLElement | null;
            if (!quietOpen || !phone) return;
            event.preventDefault();
            (event.target as HTMLElement).focus();
          }}
          onCloseAutoFocus={event => {
            // Đóng vì đã chọn một trang khác: focus đi theo trang đó, không quay về nút mở.
            if (destinationFocusPending()) {
              event.preventDefault();
              return;
            }
            const active = document.activeElement;
            // Bảng này đóng để mở hộp thoại khác thì để hộp thoại đó giữ focus.
            // Bố cục đổi khi bảng đang mở (xoay máy) thì nút cũ mất, về nút mở đang hiện.
            const back = opener.current?.isConnected ? opener.current : returnFocusRef?.current;
            if (!back?.isConnected || (active && active !== document.body)) return;
            event.preventDefault();
            back.focus();
          }}
          className={cn(
            phone
              ? "animate-sheet-up fixed inset-x-0 bottom-kb z-50 flex max-h-[calc(85dvh-var(--kb-inset))] flex-col rounded-t-[1.6rem] bg-surface pb-safe px-safe [html[data-kb=open]_&]:pb-0"
              : "fixed left-1/2 top-[calc(50%-var(--kb-inset)/2)] z-50 flex max-h-[min(85vh,44rem,calc(100dvh-var(--kb-inset)-1rem))] w-full max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col rounded-[1.6rem] bg-surface pb-2",
            className
          )}
        >
          {phone ? <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-surface-3" aria-hidden="true" /> : null}
          {closeLabel ? (
            <div className="flex shrink-0 items-center justify-between gap-2 px-5 pb-2 pt-2">
              <DialogPrimitive.Title className="m-0 min-w-0 text-base font-semibold tracking-tight text-ink">
                {title}
              </DialogPrimitive.Title>
              <DialogPrimitive.Close asChild>
                <Button variant="ghost" size="plain" className="size-11 shrink-0" aria-label={closeLabel}>
                  <X aria-hidden="true" className="text-xl" />
                </Button>
              </DialogPrimitive.Close>
            </div>
          ) : (
            <DialogPrimitive.Title className="m-0 px-5 pb-2 pt-3 [overflow-wrap:anywhere] text-base font-semibold tracking-tight text-ink">
              {title}
            </DialogPrimitive.Title>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
