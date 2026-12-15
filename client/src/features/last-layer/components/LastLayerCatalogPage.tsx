import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { ChevronLeftIcon } from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { listLastLayerCasesInBrowser, type LastLayerCatalogCase } from "@/lib/solverRuntime";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { readMasteredCaseKeys, writeMasteredCaseKeys } from "../lib/lastLayerStudy";
import { LastLayerExplorer } from "./LastLayerExplorer";

type Family = "all" | "zbll" | "1lll";

/** Trang riêng cho danh mục công thức tầng cuối: chọn một case thì quay về Thư viện để luyện case đó. */
export function LastLayerCatalogPage() {
  const { t } = useLanguage();
  const [, navigate] = useLocation();
  const [catalog, setCatalog] = useState<LastLayerCatalogCase[]>([]);
  const [family, setFamily] = useState<Family>("all");
  const [masteredKeys, setMasteredKeys] = useState<Set<string>>(() => readMasteredCaseKeys());

  useEffect(() => {
    let live = true;
    listLastLayerCasesInBrowser({ family: "all", limit: 2000 })
      .then(cases => live && setCatalog(cases))
      .catch(() => live && setCatalog([]));
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    writeMasteredCaseKeys(masteredKeys);
  }, [masteredKeys]);

  return (
    <div className={pageContainerClass("default")}>
      <Link href="/learn/review?tab=library" className={`${buttonClass("soft", "sm")} mb-4 inline-flex items-center gap-1 desk:mb-3`}>
        <ChevronLeftIcon className="text-base" aria-hidden="true" />
        {t("study.catalog.back")}
      </Link>
      <LastLayerExplorer
        standalone
        catalog={catalog}
        family={family}
        selectedCase={null}
        masteredKeys={masteredKeys}
        onFamily={setFamily}
        onSelect={item => navigate(`/learn/review?family=${item.family}&case=${encodeURIComponent(item.id)}`)}
        onMasteredChange={setMasteredKeys}
      />
    </div>
  );
}
