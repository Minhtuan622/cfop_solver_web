import type { ReactNode } from "react";
import {
  Dropdown,
  DropdownRadioGroup,
  DropdownRadioItem,
  MENU_ITEM_CHECKED_CLASS,
  MENU_ITEM_CLASS,
  MenuCheck,
} from "@/components/ui/Dropdown";
import { cn } from "@/lib/utils";

/** Một nút hiện lựa chọn đang dùng, bấm mở menu (điện thoại: bảng trượt). Thay cho hàng nút chọn chế độ, tab. */
export function MenuSelect<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  id: string;
  label: string;
  value: T;
  options: readonly { value: T; label: ReactNode }[];
  onChange: (next: T) => void;
  disabled?: boolean;
}) {
  const current = options.find(option => option.value === value);
  return (
    <Dropdown
      id={id}
      align="start"
      variant="soft"
      menuLabel={label}
      className={cn(disabled && "pointer-events-none opacity-50")}
      button={
        <>
          <span className="sr-only">{label}: </span>
          {current?.label}
        </>
      }
    >
      <DropdownRadioGroup value={value} onValueChange={next => onChange(next as T)}>
        {options.map(option => (
          <DropdownRadioItem
            key={option.value}
            value={option.value}
            disabled={disabled}
            className={cn(MENU_ITEM_CLASS, MENU_ITEM_CHECKED_CLASS, "coarse:min-h-11")}
          >
            {option.label}
            <MenuCheck />
          </DropdownRadioItem>
        ))}
      </DropdownRadioGroup>
    </Dropdown>
  );
}
