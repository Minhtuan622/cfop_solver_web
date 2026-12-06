import type { ComponentProps } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { CatalogExplorer, type CatalogExplorerCase } from "./CatalogExplorer";

type ExplorerProps = ComponentProps<typeof CatalogExplorer>;

export type FixedFamilyCatalogPanelProps<T extends CatalogExplorerCase> = {
  cases: readonly T[];
  masteredKeys: Set<string>;
  activeCase: T | null;
  onSelect: (item: T) => void;
  onMasteredChange?: (keys: Set<string>) => void;
};

type LaneConfig = {
  family?: string;
  renderPreview: ExplorerProps["renderPreview"];
  focusStorageKey?: string;
  dialogPreview?: ExplorerProps["dialogPreview"];
  catalogTitleKey: string;
  previewHintKey: string;
};

/** Bảng case của một lane không có bộ lọc họ: cùng một khung, mỗi lane chỉ khai báo xem trước, khoá lưu và chữ. */
export function FixedFamilyCatalogPanel<T extends CatalogExplorerCase>({
  cases,
  masteredKeys,
  activeCase,
  onSelect,
  onMasteredChange,
  family = "all",
  renderPreview,
  focusStorageKey,
  dialogPreview,
  catalogTitleKey,
  previewHintKey,
}: FixedFamilyCatalogPanelProps<T> & LaneConfig) {
  const { t } = useLanguage();
  return (
    <CatalogExplorer
      catalog={cases}
      family={family}
      familyOptions={null}
      selectedCase={activeCase}
      masteredKeys={masteredKeys}
      onFamily={() => undefined}
      onSelect={item => onSelect(item as T)}
      onMasteredChange={onMasteredChange}
      renderPreview={renderPreview}
      focusStorageKey={focusStorageKey}
      dialogPreview={dialogPreview}
      dialogReplayLabel={dialogPreview ? t("study.replayAlgorithm") : undefined}
      catalogTitle={t(catalogTitleKey)}
      previewHint={t(previewHintKey)}
    />
  );
}
