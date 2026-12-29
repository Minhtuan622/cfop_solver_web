import { createPortal } from "react-dom";
import { type PointerEvent as ReactPointerEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import { useSheetMode } from "@/lib/useSheetMode";

export type DropdownProps = {
  button: ReactNode;
  label?: string;
  title?: string;
  menuLabel?: string;
  id: string;
  align?: "start" | "end";
  /** Phía menu mở ra so với nút; mặc định bên dưới (navbar ở đáy hoặc cạnh màn hình thì đổi). */
  side?: "top" | "right" | "bottom" | "left";
  variant?: "button" | "nav" | "soft";
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  /** Mở khi rê chuột (chỉ với chuột; cảm ứng và bàn phím giữ cách mở bằng bấm). Mặc định bật. */
  openOnHover?: boolean;
  /** Mũi tên cạnh nút. Tắt cho nút chỉ có icon (menu ⋯). Mặc định bật. */
  showChevron?: boolean;
  /** Gọi mỗi khi menu mở hoặc đóng (vd đánh dấu đã đọc khi đóng). */
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
};

export const HOVER_OPEN_DELAY_MS = 80;
export const HOVER_CLOSE_DELAY_MS = 150;

export const DropdownItem = DropdownMenuPrimitive.Item;

export const MENU_ITEM_CLASS =
  "flex w-full cursor-pointer select-none items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-ink transition-colors data-[highlighted]:bg-menu-hover data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50";
export const MENU_ITEM_CHECKED_CLASS = "data-[state=checked]:font-semibold";
export const MENU_LABEL_CLASS =
  "px-3 pb-1 pt-2 text-xs font-semibold text-muted";

export function MenuCheck() {
  return (
    <DropdownMenuPrimitive.ItemIndicator className="ml-auto shrink-0 text-primary">
      <Check aria-hidden="true" />
    </DropdownMenuPrimitive.ItemIndicator>
  );
}
export const DropdownRadioGroup = DropdownMenuPrimitive.RadioGroup;
export const DropdownRadioItem = DropdownMenuPrimitive.RadioItem;

export function Dropdown({
  button,
  label,
  title,
  menuLabel,
  id,
  align = "end",
  side = "bottom",
  variant = "button",
  className,
  buttonClassName,
  menuClassName,
  openOnHover = true,
  showChevron = true,
  onOpenChange,
  children,
}: DropdownProps) {
  const sheet = useSheetMode();
  const [open, setOpen] = useState(false);
  const notifyRef = useRef(onOpenChange);
  notifyRef.current = onOpenChange;
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    notifyRef.current?.(open);
  }, [open]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  // Menu do rê chuột mở ra thì không trả focus về nút khi tự đóng.
  const hoverOpened = useRef(false);

  const clearTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => clearTimer, [clearTimer]);

  const schedule = (next: boolean) => (event: ReactPointerEvent) => {
    if (!openOnHover || sheet || event.pointerType !== "mouse") return;
    clearTimer();
    timer.current = setTimeout(
      () => {
        timer.current = null;
        if (next) hoverOpened.current = true;
        setOpen(next);
      },
      next ? HOVER_OPEN_DELAY_MS : HOVER_CLOSE_DELAY_MS
    );
  };
  const cancel = (event: ReactPointerEvent) => {
    if (!openOnHover || sheet || event.pointerType !== "mouse") return;
    clearTimer();
  };

  return (
    <div className={cn("relative", className)}>
      {sheet && open
        ? createPortal(
            <div
              className="fixed inset-0 z-[45] bg-ink/40"
              aria-hidden="true"
              data-testid="dropdown-sheet-backdrop"
              onPointerDown={() => setOpen(false)}
            />,
            document.body
          )
        : null}
      <DropdownMenuPrimitive.Root
        modal={false}
        open={open}
        onOpenChange={next => {
          clearTimer();
          setOpen(next);
        }}
      >
        <DropdownMenuPrimitive.Trigger
          asChild
          onPointerDown={event => {
            // Đang mở nhờ rê chuột thì bấm giữ nguyên menu thay vì đóng lại.
            if (openOnHover && event.pointerType === "mouse" && open) {
              event.preventDefault();
              clearTimer();
            }
          }}
        >
          <button
            ref={triggerRef}
            type="button"
            onPointerEnter={schedule(true)}
            onPointerLeave={schedule(false)}
            className={cn(
              "group inline-flex items-center justify-center gap-1.5 whitespace-nowrap text-sm font-semibold transition-colors",
              variant === "nav"
                ? "rounded-full px-3.5 py-2 text-muted hover:bg-surface-2 hover:text-ink data-[state=open]:bg-surface-2 data-[state=open]:text-ink"
                : variant === "soft"
                  ? "rounded-full bg-surface-2 px-3.5 py-2 text-ink hover:bg-surface-3 data-[state=open]:bg-surface-3"
                  : "rounded-full bg-surface px-3.5 py-2 text-ink hover:bg-surface-2 data-[state=open]:bg-surface-2",
              buttonClassName
            )}
            aria-label={label}
            title={title}
          >
            {button}
            {showChevron ? (
              <ChevronDown
                className="text-sm transition-transform duration-200 group-aria-expanded:rotate-180"
                aria-hidden="true"
              />
            ) : null}
          </button>
        </DropdownMenuPrimitive.Trigger>
        <DropdownMenuPrimitive.Portal>
          <DropdownMenuPrimitive.Content
            data-dropdown-sheet={sheet ? "true" : undefined}
            id={id}
            align={align}
            side={side}
            sideOffset={6}
            collisionPadding={8}
            aria-label={menuLabel ?? label}
            onPointerEnter={cancel}
            onPointerLeave={schedule(false)}
            onPointerDownOutside={event => {
              // Bấm vào chính nút đang mở nhờ rê chuột: giữ menu mở.
              const original = event.detail.originalEvent;
              if (
                openOnHover &&
                original.pointerType === "mouse" &&
                triggerRef.current?.contains(original.target as Node)
              )
                event.preventDefault();
            }}
            onCloseAutoFocus={event => {
              // Lệnh vừa chọn đã đưa con trỏ tới chỗ khác (vd ô soạn tin) thì đừng kéo về nút.
              const active = document.activeElement;
              if (hoverOpened.current || (active && active !== document.body && active !== triggerRef.current)) event.preventDefault();
              hoverOpened.current = false;
            }}
            className={cn(
              "z-50 min-w-52 overflow-y-auto rounded-2xl bg-menu p-1.5",
              !sheet && "max-h-[var(--radix-dropdown-menu-content-available-height)]",
              menuClassName,
              sheet &&
                "animate-sheet-up max-h-[75dvh] w-full min-w-0 max-w-none rounded-b-none rounded-t-[1.6rem] p-2 pb-sheet"
            )}
          >
            {children}
          </DropdownMenuPrimitive.Content>
        </DropdownMenuPrimitive.Portal>
      </DropdownMenuPrimitive.Root>
    </div>
  );
}
