import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { Check, MoreHorizontal, Pencil, Trash2 } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import type { SolveHistoryEntry, SolvePenalty } from "@/lib/solveHistory";
import { cn } from "@/lib/utils";

/** Menu ⋯ của một dòng lượt giải: +2, DNF, sửa, xóa. Dùng ở Bấm giờ và Kết quả. */
export function SolveActionsMenu({
  entry,
  onPenalty,
  onEdit,
  onDelete,
  label,
}: {
  /** Tên riêng cho nút ⋯ khi danh sách cần phân biệt từng lượt. */
  label?: string;
  entry: SolveHistoryEntry;
  onPenalty: (entry: SolveHistoryEntry, penalty: Exclude<SolvePenalty, "none">) => void;
  onEdit: (entry: SolveHistoryEntry) => void;
  onDelete: (entry: SolveHistoryEntry) => void;
}) {
  const { t } = useLanguage();
  const penaltyItem = (penalty: Exclude<SolvePenalty, "none">) => (
    <DropdownItem className={MENU_ITEM_CLASS} onSelect={() => onPenalty(entry, penalty)}>
      {penalty}
      {entry.penalty === penalty ? <Check className="ml-auto text-base text-primary" aria-hidden="true" /> : null}
    </DropdownItem>
  );
  return (
    <Dropdown
      id={`solve-actions-${entry.id}`}
      label={label ?? t("timer.recent.menu")}
      variant="nav"
      showChevron={false}
      openOnHover={false}
      buttonClassName="size-8 shrink-0 px-0 py-0 coarse:size-11"
      button={<MoreHorizontal className="text-base" aria-hidden="true" />}
    >
      {penaltyItem("+2")}
      {penaltyItem("DNF")}
      <DropdownItem className={MENU_ITEM_CLASS} onSelect={() => onEdit(entry)}>
        <Pencil className="text-base" aria-hidden="true" />
        {t("timer.edit")}
      </DropdownItem>
      <DropdownItem className={cn(MENU_ITEM_CLASS, "text-danger")} onSelect={() => onDelete(entry)}>
        <Trash2 className="text-base" aria-hidden="true" />
        {t("timer.recent.delete")}
      </DropdownItem>
    </Dropdown>
  );
}
