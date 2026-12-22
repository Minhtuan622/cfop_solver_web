import { useLanguage } from "@/contexts/LanguageContext";
import { useCallback, useState, type KeyboardEvent } from "react";
import { CubeNet } from "@/components/common/CubeNet";
import { PracticeGroupPreview } from "@/features/last-layer/components/PracticeGroupPreview";
import { CaseDiagramImage } from "@/features/last-layer/components/CaseDiagramImage";
import { CubeAlgorithmReplay } from "@/components/common/CubeAlgorithmReplay";
import { invertAlgorithm } from "@/lib/fastCube";
import {
  CatalogExplorer,
  type CatalogExplorerPreviewProps,
} from "@/features/last-layer/components/CatalogExplorer";
import { Button } from "@/components/ui/Button";
import { Printer } from "@/components/ui/Icon";
import type { CfopCatalogCase } from "../lib/cfopCatalog";
import { CFOP_CASES } from "../lib/cfopCatalogData";
import type { CfopCustomAlgorithms } from "../lib/cfopCustomAlgorithms";
import { CfopAlgorithmEditor } from "./CfopAlgorithmEditor";
import { CfopSheetDialog } from "./CfopSheetDialog";

const DEFAULT_CASES = new Map(CFOP_CASES.map(row => [row.id, row]));

/** Nhóm OLL/PLL lưu bằng mã viết thường; hiện tên như cuber vẫn gọi. */
const GROUP_LABELS: Readonly<Record<string, string>> = {
  oll: "OLL",
  pll: "PLL",
  "oh-oll": "OH · OLL",
  "oh-pll": "OH · PLL",
};
/** Nhóm của F2L, COLL, OLLCP chỉ là "BL", "AS"…: ghi thêm tên bộ để khỏi lẫn. */
const PREFIXED_FAMILIES: Readonly<Record<string, string>> = { f2l: "F2L", coll: "COLL", ollcp: "OLLCP" };
const groupLabel = (name: string, family?: string) => {
  const prefix = family ? PREFIXED_FAMILIES[family] : undefined;
  return prefix ? `${prefix} · ${name}` : (GROUP_LABELS[name] ?? name);
};

const LAST_LAYER_FAMILIES = new Set(["oll", "pll", "coll", "ollcp", "oh-oll", "oh-pll"]);

function CfopInlinePreview({
  state,
  label,
  compact = false,
  onClick,
  family,
}: CatalogExplorerPreviewProps) {
  const { t } = useLanguage();
  const interactive = Boolean(onClick);
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (!onClick || (event.key !== "Enter" && event.key !== " ")) return;
      event.preventDefault();
      onClick();
    },
    [onClick]
  );
  if (family && LAST_LAYER_FAMILIES.has(family)) {
    return (
      <PracticeGroupPreview
        state={state}
        label={label}
        compact={compact}
        onClick={onClick}
      />
    );
  }
  return (
    <div
      aria-label={t("study.previewOf", { label })}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      title={interactive ? t("study.enlargePreview", { label }) : undefined}
      className={interactive ? "w-full cursor-pointer" : "w-full"}
      style={{ width: "100%", maxWidth: compact ? "6.5rem" : "24rem" }}
    >
      <CubeNet state={state} />
    </div>
  );
}

function CfopNetPreview(props: CatalogExplorerPreviewProps) {
  return (
    <CaseDiagramImage
      lane="cfop"
      {...props}
      state={`cfop:${props.caseId ?? props.label}`}
      fallback={<CfopInlinePreview {...props} />}
    />
  );
}

function CfopReplayPreview({
  algorithm,
  replayToken,
}: CatalogExplorerPreviewProps) {
  const { language } = useLanguage();
  const setup = algorithm ? invertAlgorithm(algorithm) : "";
  return (
    <div className="h-72 w-full overflow-hidden rounded-xl bg-surface">
      <CubeAlgorithmReplay
        eventId="333"
        puzzle="3x3x3"
        scramble={setup}
        algorithm={algorithm ?? ""}
        language={language}
        replayToken={replayToken}
      />
    </div>
  );
}

const FAMILY_OPTIONS = [
  { value: "all", label: "ALL" },
  { value: "f2l", label: "F2L" },
  { value: "oll", label: "OLL" },
  { value: "pll", label: "PLL" },
  { value: "coll", label: "COLL" },
  { value: "ollcp", label: "OLLCP" },
  { value: "oh-oll", label: "OH · OLL" },
  { value: "oh-pll", label: "OH · PLL" },
] as const;

export function CfopCatalogPanel({
  cases,
  masteredKeys,
  activeCase,
  onSelect,
  onMasteredChange,
  customAlgorithms,
  onCustomAlgorithmChange,
  practicedKeys,
}: {
  cases: readonly CfopCatalogCase[];
  masteredKeys: Set<string>;
  activeCase: CfopCatalogCase | null;
  onSelect: (item: CfopCatalogCase) => void;
  onMasteredChange?: (keys: Set<string>) => void;
  customAlgorithms: CfopCustomAlgorithms;
  /** Đổi công thức riêng của một case; chuỗi rỗng là về mặc định. */
  onCustomAlgorithmChange: (caseId: string, algorithm: string) => void;
  /** Khoá `family:id` của các case đã có lịch sử luyện. */
  practicedKeys: ReadonlySet<string>;
}) {
  const { t } = useLanguage();
  const [family, setFamily] = useState<string>("all");
  const [sheetOpen, setSheetOpen] = useState(false);
  return (
    <>
    <CatalogExplorer
      catalog={cases}
      family={family}
      familyOptions={FAMILY_OPTIONS}
      selectedCase={activeCase}
      masteredKeys={masteredKeys}
      onFamily={setFamily}
      onSelect={item => onSelect(item as CfopCatalogCase)}
      onMasteredChange={onMasteredChange}
      renderPreview={CfopNetPreview}
      focusStorageKey="cfop"
      groupLabel={groupLabel}
      dialogPreview={CfopReplayPreview}
      dialogReplayLabel={t("study.replayAlgorithm")}
      catalogTitle={t("cfop.catalogTitle")}
      previewHint={t("study.previewHintReplay")}
      toolbarExtra={
        <Button size="sm" variant="soft" icon={<Printer className="text-base" aria-hidden="true" />} onClick={() => setSheetOpen(true)}>
          {t("cfop.sheet.open")}
        </Button>
      }
      dialogExtra={item => {
        const defaultCase = DEFAULT_CASES.get(item.id);
        if (!defaultCase) return null;
        return (
          <CfopAlgorithmEditor
            caseId={item.id}
            defaultAlgorithm={defaultCase.algorithm}
            family={defaultCase.family}
            customAlgorithm={customAlgorithms[item.id]?.algorithm ?? ""}
            onChange={algorithm => onCustomAlgorithmChange(item.id, algorithm)}
          />
        );
      }}
    />
    <CfopSheetDialog
      open={sheetOpen}
      onOpenChange={setSheetOpen}
      cases={cases}
      custom={customAlgorithms}
      practicedKeys={practicedKeys}
      masteredKeys={masteredKeys}
    />
    </>
  );
}
