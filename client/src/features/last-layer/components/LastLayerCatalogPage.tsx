import { useStoredStudyReload } from "@/lib/useStoredStudyReload";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { listLastLayerCasesInBrowser, type LastLayerCatalogCase } from "@/lib/solverRuntime";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { Select } from "@/components/ui/Select";
import { useLanguage } from "@/contexts/LanguageContext";
import { readMasteredCaseKeys, writeMasteredCaseKeys } from "../lib/lastLayerStudy";
import {
  LIBRARY_GROUPS,
  librarySetById,
  librarySetsOfGroup,
  reviewHrefForCase,
  type AlgorithmLibrarySet,
} from "../lib/algorithmLibrarySets";
import type { StudyLaneGroupId } from "../lib/studyLaneGroups";
import { LastLayerExplorer } from "./LastLayerExplorer";
import { AlgorithmLibraryLane, librarySetCases, librarySetCount } from "./AlgorithmLibraryLane";
import { CatalogPagePickerProvider, CatalogSearchProvider } from "./CatalogPageContext";
import { Button } from "@/components/ui/Button";
import { matchesCaseQuery } from "../lib/matchesCaseQuery";

type Family = "all" | "zbll" | "1lll";

const labelOfSet = (t: ReturnType<typeof useLanguage>["t"], set: AlgorithmLibrarySet, lastLayerCount: number) =>
  t(set.labelKey, { count: set.lane === "lastLayer" ? lastLayerCount : (librarySetCount(set) ?? 0) });

const readSetFromUrl = () =>
  librarySetById(typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("set"));

function LibrarySetPicker({
  value,
  lastLayerCount,
  onChange,
}: {
  value: AlgorithmLibrarySet;
  lastLayerCount: number;
  onChange: (set: AlgorithmLibrarySet) => void;
}) {
  const { t } = useLanguage();
  const sets = librarySetsOfGroup(value.group);
  const labelOf = (set: AlgorithmLibrarySet) => labelOfSet(t, set, lastLayerCount);
  return (
    <div className="grid w-full grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2 sm:flex sm:w-auto sm:flex-none">
      <Select
        aria-label={t("study.groupLabel")}
        className="min-w-0 sm:w-36"
        buttonClassName="h-10 whitespace-nowrap [&>span]:truncate"
        value={value.group}
        onChange={event => onChange(librarySetsOfGroup(event.target.value as StudyLaneGroupId)[0])}
      >
        {LIBRARY_GROUPS.map(group => (
          <option key={group.id} value={group.id}>
            {t(group.labelKey)}
          </option>
        ))}
      </Select>
      <Select
        aria-label={t("library.setLabel")}
        className="min-w-0 sm:w-64"
        buttonClassName="h-10 whitespace-nowrap [&>span]:truncate"
        value={value.id}
        disabled={sets.length < 2}
        onChange={event => onChange(librarySetById(event.target.value))}
      >
        {sets.map(set => (
          <option key={set.id} value={set.id}>
            {labelOf(set)}
          </option>
        ))}
      </Select>
      {/* Điện thoại: ô chọn cắt bớt tên dài, nên ghi đủ tên ở dòng dưới. */}
      <p className="col-span-2 m-0 text-xs text-muted sm:hidden">{labelOf(value)}</p>
    </div>
  );
}

/**
 * Trang Thư viện công thức: chọn event rồi chọn bộ (ZBLL/1LLL, CFOP, Roux, BLD, 2×2, Pyraminx, Skewb,
 * Square-1, 4×4, 5×5, FTO). Chọn một case thì mở case đó ở trang Ôn tập để luyện.
 */
export function LastLayerCatalogPage() {
  const [, navigate] = useLocation();
  const [set, setSet] = useState<AlgorithmLibrarySet>(readSetFromUrl);
  const [catalog, setCatalog] = useState<LastLayerCatalogCase[]>([]);
  const [family, setFamily] = useState<Family>("all");
  const [masteredKeys, setMasteredKeys] = useState<Set<string>>(() => readMasteredCaseKeys());
  useStoredStudyReload(() => setMasteredKeys(readMasteredCaseKeys()));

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

  const query = useRef("");
  const carried = useRef<string | undefined>(undefined);
  const onQueryChange = useCallback((value: string) => {
    query.current = value;
  }, []);
  const { t, language } = useLanguage();

  const chooseSet = (next: AlgorithmLibrarySet) => {
    carried.current = query.current || undefined;
    setSet(next);
    // Giữ bộ đang xem trên địa chỉ, để tải lại hoặc quay lại từ trang Ôn tập vẫn đúng bộ đó.
    const url = new URL(window.location.href);
    url.searchParams.set("set", next.id);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  };
  const openCase = (item: { id: string; family: string }) => navigate(reviewHrefForCase(set, item));

  // Bộ đang xem không có case khớp thì chỉ sang bộ khác cùng loại khối đang có.
  const noMatch = (text: string) => {
    const needle = text.trim().toLowerCase();
    const found = librarySetsOfGroup(set.group)
      .filter(other => other.id !== set.id)
      .map(other => ({
        other,
        count: librarySetCases(other, language, catalog).filter(item => matchesCaseQuery(item, needle)).length,
      }))
      .filter(entry => entry.count > 0);
    return found.length ? (
      <div className="mt-3 flex flex-col items-start gap-2">
        {found.map(({ other, count }) => (
          <Button key={other.id} type="button" variant="primary" size="sm" onClick={() => chooseSet(other)}>
            {t("library.matchesIn", { count, set: labelOfSet(t, other, catalog.length).replace(/ · \d+$/, "") })}
          </Button>
        ))}
      </div>
    ) : null;
  };

  const picker = useMemo(
    () => <LibrarySetPicker value={set} lastLayerCount={catalog.length} onChange={chooseSet} />,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [set, catalog.length]
  );

  return (
    <div className={pageContainerClass("default")}>
      <header className="mb-3 px-1">
        <h1 className="m-0 text-lg font-semibold tracking-tight text-ink">{t("nav.catalog")}</h1>
        <p className="m-0 text-sm text-muted">{t("library.intro")}</p>
      </header>
      <CatalogPagePickerProvider value={picker}>
      <CatalogSearchProvider value={{ initialQuery: carried.current, onQueryChange, noMatch }}>
        {set.lane === "lastLayer" ? (
          <LastLayerExplorer
            standalone
            catalog={catalog}
            family={family}
            selectedCase={null}
            masteredKeys={masteredKeys}
            onFamily={setFamily}
            onSelect={openCase}
            onMasteredChange={setMasteredKeys}
          />
        ) : (
          <AlgorithmLibraryLane key={set.id} set={set} onOpenCase={openCase} />
        )}
      </CatalogSearchProvider>
      </CatalogPagePickerProvider>
    </div>
  );
}
