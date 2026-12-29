import { useState, type ComponentProps, type ReactNode } from "react";
import { LayoutGrid, SlidersHorizontal } from "@/components/ui/Icon";
import { RoundButton } from "@/components/ui/DesignSystem";
import { useLanguage } from "@/contexts/LanguageContext";
import type { DeskLayoutControls } from "@/lib/deskLayout";
import { LayoutSheet } from "./LayoutSheet";
import { OptionsGroup, OptionsRow, OptionsSheet } from "./OptionsSheet";

type LayoutSheetProps = ComponentProps<typeof LayoutSheet>;

/**
 * Cấu hình bảng bố cục của trang; nút "Bố cục" luôn nằm cuối bảng tùy chọn.
 * `desk`: trang có bố cục tự do trên máy tính; ở máy tính nút này mở chế độ sửa ngay trên trang.
 */
export type PageLayoutOptions = Omit<LayoutSheetProps, "open" | "onOpenChange"> & { desk?: DeskLayoutControls };

/** Nút mở bảng tùy chọn: cùng biểu tượng, cỡ và nhãn ở mọi màn hình. */
export function OptionsButton({
  label,
  icon,
  expanded,
  onClick,
  className,
}: {
  label?: string;
  /** Biểu tượng riêng khi nút chỉ làm một việc (ví dụ bố cục); mặc định là thanh trượt. */
  icon?: ReactNode;
  expanded?: boolean;
  onClick: () => void;
  className?: string;
}) {
  const { t } = useLanguage();
  return (
    <RoundButton
      label={label ?? t("options.title")}
      icon={icon ?? <SlidersHorizontal aria-hidden="true" />}
      size="sm"
      aria-haspopup="dialog"
      aria-expanded={expanded}
      data-page-options
      className={className}
      onClick={event => {
        // Chỉ bỏ focus khi bấm chuột hoặc chạm; mở bằng bàn phím thì đóng bảng phải quay về đúng nút này.
        if (event.detail > 0) event.currentTarget.blur();
        onClick();
      }}
    />
  );
}

/**
 * Nút "Tùy chọn" duy nhất của một màn hình. Mọi tùy chọn của trang (bố cục, nhập xuất, chế độ, thiết bị…)
 * nằm trong bảng này thay vì rải nút khắp giao diện. Điện thoại: bảng trượt từ dưới; máy lớn: hộp giữa màn hình.
 *
 * `children` có thể là hàm nhận `close` để một hàng đóng bảng trước khi mở hộp thoại khác.
 */
export function PageOptions({
  title,
  label,
  icon,
  layout,
  children,
  open: openProp,
  onOpenChange,
  className,
}: {
  /** Tiêu đề bảng; mặc định "Tùy chọn". */
  title?: string;
  /** Nhãn đọc màn hình và chú thích của nút; mặc định "Tùy chọn". */
  label?: string;
  icon?: ReactNode;
  layout?: PageLayoutOptions;
  children?: ReactNode | ((close: () => void) => ReactNode);
  /** Điều khiển từ ngoài khi trang cần tự mở bảng (ví dụ phím tắt). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}) {
  const { t } = useLanguage();
  const [ownOpen, setOwnOpen] = useState(false);
  const [layoutOpen, setLayoutOpen] = useState(false);
  const open = openProp ?? ownOpen;
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };
  const close = () => setOpen(false);
  const text = label ?? t("options.title");
  const { desk, ...sheetLayout } = layout ?? ({} as Partial<PageLayoutOptions>);
  const deskActive = Boolean(desk?.active);

  return (
    <>
      <OptionsButton label={text} icon={icon} expanded={open} className={className} onClick={() => setOpen(true)} />
      <OptionsSheet open={open} onOpenChange={setOpen} title={title ?? text}>
        {typeof children === "function" ? children(close) : children}
        {layout ? (
          <OptionsGroup title={t("options.layout")}>
            {deskActive ? (
              <OptionsRow
                icon={<LayoutGrid aria-hidden="true" />}
                label={t("layout.desk.edit")}
                hint={t("layout.desk.editHint")}
                data-testid="desk-layout-edit"
                onClick={() => {
                  close();
                  desk?.startEditing();
                }}
              />
            ) : (
              <OptionsRow
                icon={<LayoutGrid aria-hidden="true" />}
                label={t("layout.open")}
                hint={t("options.layoutHint")}
                onClick={() => {
                  close();
                  setLayoutOpen(true);
                }}
              />
            )}
          </OptionsGroup>
        ) : null}
      </OptionsSheet>
      {layout && !deskActive ? <LayoutSheet {...(sheetLayout as PageLayoutOptions)} open={layoutOpen} onOpenChange={setLayoutOpen} /> : null}
    </>
  );
}
