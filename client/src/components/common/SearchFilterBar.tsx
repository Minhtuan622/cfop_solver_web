import { useState, type ReactNode } from "react";
import { Search, SlidersHorizontal, X } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { RoundButton } from "@/components/ui/DesignSystem";
import { OptionsSheet } from "@/components/common/OptionsSheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { cn } from "@/lib/utils";

export const PHONE_FILTER_QUERY =
  "(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)";

export type SearchFieldProps = {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  id?: string;
  maxLength?: number;
  className?: string;
};

/** Ô tìm kiếm bo tròn có kính lúp bên trái và nút xóa khi đã gõ. */
export function SearchField({
  value,
  onChange,
  label,
  placeholder,
  id,
  maxLength,
  className,
}: SearchFieldProps) {
  const { t } = useLanguage();
  return (
    <div className={cn("relative min-w-0", className)}>
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted"
        aria-hidden="true"
      />
      <input
        id={id}
        type="search"
        aria-label={label}
        className="h-10 w-full min-w-0 rounded-full bg-surface-2 pl-9 pr-9 text-sm text-ink transition-colors placeholder:text-placeholder hover:bg-surface-3 focus:bg-surface-3 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60 [&::-webkit-search-cancel-button]:appearance-none"
        value={value}
        placeholder={placeholder ?? label}
        maxLength={maxLength}
        onChange={event => onChange(event.target.value)}
      />
      {value ? (
        <button
          type="button"
          aria-label={t("common.clearSearch")}
          className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-sm text-muted transition-colors hover:bg-surface hover:text-ink"
          onClick={() => onChange("")}
        >
          <X aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export type SearchFilterBarProps = {
  /** Bỏ trống cả hai thì thanh chỉ có bộ lọc. */
  query?: string;
  onQueryChange?: (value: string) => void;
  searchLabel?: string;
  placeholder?: string;
  inputId?: string;
  maxLength?: number;
  /** Tiêu đề bảng lọc trên điện thoại và nhãn nút mở nó. */
  filtersLabel?: string;
  /** Các ô lọc hiện ngay trên hàng (tablet, desktop). */
  children?: ReactNode;
  /** Nội dung bảng lọc trên điện thoại; mặc định dùng lại children. */
  sheetContent?: ReactNode;
  /** Số bộ lọc đang khác mặc định; hiện chấm trên nút lọc của điện thoại. */
  activeCount?: number;
  onReset?: () => void;
  resetLabel?: string;
  /**
   * Điện thoại: tóm tắt đang lọc gì, hiện dưới ô tìm kèm nút đặt lại, và nút lọc ghi số điều kiện thay cho chấm tròn.
   */
  summary?: string;
  /** Phần luôn hiện ở cuối hàng (đếm kết quả, nút phụ). */
  trailing?: ReactNode;
  /** false: điện thoại vẫn hiện bộ lọc trên hàng thay vì gom vào bảng. */
  collapseOnPhone?: boolean;
  /** true: mọi màn hình đều gom bộ lọc vào bảng mở bằng nút lọc, hàng chỉ còn ô tìm. */
  alwaysCollapse?: boolean;
  /** true: các ô lọc chia đều một hàng riêng dưới ô tìm (dùng trong cột hẹp). */
  stretchFilters?: boolean;
  /** Phần đứng trước ô tìm trên cùng hàng (ví dụ ô chọn bộ công thức). */
  leading?: ReactNode;
  /** Không nền, không đệm: dùng khi thanh nằm trong một khối đã có nền. */
  bare?: boolean;
  className?: string;
};

/**
 * Thanh tìm kiếm và bộ lọc dùng chung: ô tìm bo tròn chiếm phần rộng, các ô lọc theo sau.
 * Điện thoại: bộ lọc gom vào một bảng trượt mở bằng nút lọc tròn cạnh ô tìm.
 */
export function SearchFilterBar({
  query,
  onQueryChange,
  searchLabel,
  placeholder,
  inputId,
  maxLength,
  filtersLabel,
  children,
  sheetContent,
  activeCount = 0,
  onReset,
  resetLabel,
  summary,
  trailing,
  collapseOnPhone = true,
  alwaysCollapse = false,
  stretchFilters = false,
  leading,
  bare = false,
  className,
}: SearchFilterBarProps) {
  const { t } = useLanguage();
  const phone = useMediaQuery(PHONE_FILTER_QUERY);
  const [sheetOpen, setSheetOpen] = useState(false);
  const hasSearch = onQueryChange !== undefined;
  const hasFilters = children !== undefined && children !== null && children !== false;
  const collapsed = hasFilters && (alwaysCollapse || (phone && collapseOnPhone));
  const filtersTitle = filtersLabel ?? t("common.filters");
  const resetText = resetLabel ?? t("common.resetFilters");

  return (
    <section
      className={cn(!bare && "rounded-card bg-surface p-3", className)}
      aria-label={filtersTitle}
      role={hasSearch ? "search" : undefined}
    >
      <div className="flex flex-wrap items-center gap-2">
        {leading}
        {hasSearch ? (
          <SearchField
            id={inputId}
            value={query ?? ""}
            onChange={onQueryChange}
            label={searchLabel ?? t("common.search")}
            placeholder={placeholder}
            maxLength={maxLength}
            className={cn("flex-1", collapsed ? "basis-32" : "basis-48")}
          />
        ) : null}

        {collapsed ? (
          <span className="relative inline-flex">
            <RoundButton
              size="sm"
              label={summary && activeCount > 0 ? t("common.filtersActive", { label: filtersTitle, count: activeCount }) : filtersTitle}
              icon={<SlidersHorizontal />}
              aria-haspopup="dialog"
              className="h-10 w-10"
              onClick={() => setSheetOpen(true)}
            />
            {activeCount > 0 && summary ? (
              <span
                className="pointer-events-none absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-xs font-bold leading-none tabular-nums text-on-primary"
                aria-hidden="true"
              >
                {activeCount}
              </span>
            ) : activeCount > 0 ? (
              <span
                className="pointer-events-none absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-primary"
                aria-hidden="true"
              />
            ) : null}
          </span>
        ) : hasFilters ? (
          <div
            className={cn(
              "min-w-0 items-center gap-2",
              "flex flex-wrap",
              phone && "w-full [&>*]:min-w-0 [&>*]:flex-auto",
              stretchFilters && !phone && "w-full [&>*]:min-w-0 [&>*]:flex-1 [&>*]:basis-28",
              !hasSearch && "flex-1"
            )}
          >
            {children}
            {onReset && activeCount > 0 ? (
              <Button
                type="button"
                variant="link"
                size="plain"
                className="w-fit px-1.5 py-1.5 text-xs"
                onClick={onReset}
              >
                {resetText}
              </Button>
            ) : null}
          </div>
        ) : null}

        {trailing}
      </div>

      {collapsed && summary ? (
        <div className="mt-2 flex min-w-0 items-center justify-between gap-3 px-1 text-xs text-muted">
          <p className="m-0 min-w-0">{summary}</p>
          {onReset && activeCount > 0 ? (
            <Button type="button" variant="link" size="plain" className="min-h-6 shrink-0 text-xs" onClick={onReset}>
              {resetText}
            </Button>
          ) : null}
        </div>
      ) : null}

      {collapsed ? (
        <OptionsSheet open={sheetOpen} onOpenChange={setSheetOpen} title={filtersTitle}>
          {sheetContent ?? <div className="flex flex-col gap-3 [&>*]:w-full">{children}</div>}
          {onReset && activeCount > 0 ? (
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => {
                onReset();
                setSheetOpen(false);
              }}
            >
              {resetText}
            </Button>
          ) : null}
        </OptionsSheet>
      ) : null}
    </section>
  );
}
