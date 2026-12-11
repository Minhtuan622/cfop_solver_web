import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  CaseStudyLaneShell,
  useCaseStudyLane,
  type CaseStudyLaneStats,
} from "@/features/case-study";
import { StudyCasePanel } from "@/features/last-layer/components/StudyCasePanel";
import { CfopCatalogPanel } from "./CfopCatalogPanel";
import {
  CFOP_CATALOG,
  CFOP_COUNTS,
  type CfopCatalogCase,
} from "../lib/cfopCatalog";
import { cfopLaneStore as STORE, exportCfopStudy } from "../lib/cfopStudy";
import { effectiveAlgorithm } from "../lib/cfopCustomAlgorithms";
import { useCfopCustomAlgorithms } from "../lib/useCfopCustomAlgorithms";


export function CfopStudyLab({
  language,
  onStatsChange,
}: {
  language: "vi" | "en";
  onStatsChange?: (stats: CaseStudyLaneStats) => void;
}) {
  const { t } = useLanguage();
  const [caseView, setCaseView] = useState<"2d" | "3d">("2d");
  const { custom, setAlgorithm } = useCfopCustomAlgorithms();
  /** Danh mục dùng công thức người dùng đã chọn; ảnh case giữ nguyên trạng thái mặc định. */
  const catalog = useMemo(
    () => CFOP_CATALOG.map(item => {
      const algorithm = effectiveAlgorithm(custom, item.id, item.algorithm);
      return algorithm === item.algorithm ? item : { ...item, algorithm };
    }),
    [custom],
  );
  const lane = useCaseStudyLane<CfopCatalogCase, ReturnType<typeof STORE.grade>>({
    store: STORE,
    catalog,
    onStatsChange,
  });

  const practicedKeys = useMemo(() => new Set(Object.keys(lane.study.records)), [lane.study.records]);
  const { activeCase, onSelect: selectCase } = lane.catalogPanelProps;
  useEffect(() => {
    // Đổi công thức riêng thì case đang luyện phải lấy công thức mới.
    if (!activeCase) return;
    const fresh = catalog.find(item => item.id === activeCase.id && item.family === activeCase.family);
    if (fresh && fresh.algorithm !== activeCase.algorithm) selectCase(fresh);
  }, [catalog, activeCase, selectCase]);

  return (
    <CaseStudyLaneShell
      lane={lane}
      summary={t("cfop.laneSummary", {
        f2l: CFOP_COUNTS.f2l,
        oll: CFOP_COUNTS.oll,
        pll: CFOP_COUNTS.pll,
        coll: CFOP_COUNTS.coll,
        ollcp: CFOP_COUNTS.ollcp,
        ohOll: CFOP_COUNTS.ohOll,
        ohPll: CFOP_COUNTS.ohPll,
      })}
      backupFileName="cfop-cfop-study-backup.json"
      exportBackup={() => exportCfopStudy(lane.study, lane.masteredKeys)}
      casePanel={
        <StudyCasePanel
          {...lane.casePanelProps}
          loading={false}
          view={caseView}
          onViewChange={setCaseView}
        />
      }
      catalogPanel={
        <CfopCatalogPanel
          {...lane.catalogPanelProps}
          customAlgorithms={custom}
          onCustomAlgorithmChange={setAlgorithm}
          practicedKeys={practicedKeys}
        />
      }
    />
  );
}
