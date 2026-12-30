import { readHistoryView, scrollContainerOf, writeHistoryView } from "@/lib/historyViewState";
import { settlePosition } from "@/lib/settlePosition";
import {
  ChevronLeftIcon,
  ChevronRight,
  Dices,
} from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/Button";
import { SearchFilterBar } from "@/components/common/SearchFilterBar";
import { Select } from "@/components/ui/Select";
import { buttonClass } from "@/components/ui/Button";
import { PickingCaseContext } from "@/features/case-study/casePickContext";
import { readFocusSet, writeFocusSet } from "../lib/focusSet";
import type { CatalogExplorerCase, CatalogExplorerPreviewProps, CatalogGroupEntry } from "../lib/catalogExplorerTypes";
import { CatalogBulkBar } from "./CatalogBulkBar";
import { CatalogCaseCard } from "./CatalogCaseCard";
import { CatalogFocusPanel } from "./CatalogFocusPanel";
import { CatalogGroupGrid } from "./CatalogGroupGrid";
import { CatalogPreviewDialog } from "./CatalogPreviewDialog";
import { useCatalogPagePicker, useCatalogSearch } from "./CatalogPageContext";
import { caseQueryRank, matchesCaseQuery } from "../lib/matchesCaseQuery";

export type {
  CatalogExplorerCase,
  CatalogExplorerPreviewProps,
} from "../lib/catalogExplorerTypes";

type Family = string;

const DEFAULT_FAMILY_OPTIONS = [
  { value: "all", label: "ALL" },
  { value: "zbll", label: "ZBLL" },
  { value: "1lll", label: "1LLL" },
] as const;

type Props = {
  catalog: readonly CatalogExplorerCase[];
  family: Family;
  selectedCase: CatalogExplorerCase | null;
  masteredKeys: Set<string>;
  onFamily: (family: Family) => void;
  onSelect: (catalogCase: CatalogExplorerCase) => void;
  onMasteredChange?: (keys: Set<string>) => void;
  familyOptions?: readonly { value: string; label: string }[] | null;
  catalogTitle: string;
  previewHint: string;
  renderPreview: ComponentType<CatalogExplorerPreviewProps>;
  dialogPreview?: ComponentType<CatalogExplorerPreviewProps>;
  dialogReplayLabel?: string;
  focusStorageKey?: string;
  /** Dedicated catalog page: always open, no collapsible header. */
  standalone?: boolean;
  /** Nút thêm cạnh ô tìm kiếm, ví dụ "In bảng". */
  toolbarExtra?: ReactNode;
  /** Phần thêm trong hộp xem case, ví dụ chọn công thức riêng. */
  dialogExtra?: (catalogCase: CatalogExplorerCase) => ReactNode;
  /** Tên hiển thị của nhóm, khi tên lưu trong dữ liệu là mã (ví dụ "oh-oll"). */
  groupLabel?: (name: string, family?: string) => string;
};

const keyOf = (catalogCase: CatalogExplorerCase) =>
  `${catalogCase.family}:${catalogCase.id}`;

const SEARCH_RESULT_LIMIT = 40;
/** Bảng chọn: bộ nhỏ hơn mức này thì liệt kê thẳng mọi trường hợp, khỏi mở nhóm. */
const FLAT_PICK_LIMIT = 60;
/** `anchor`, `offset`: case vừa mở và chỗ nó đứng trong khung, để bấm Quay lại thấy đúng case đó ở đúng chỗ. */
type CatalogView = { group: string; query: string; anchor: string; offset: number; family: string; unmastered: boolean };

export function CatalogExplorer({
  catalog,
  family,
  selectedCase,
  masteredKeys,
  onFamily,
  onSelect,
  onMasteredChange,
  familyOptions = DEFAULT_FAMILY_OPTIONS,
  catalogTitle,
  previewHint,
  renderPreview: Preview,
  dialogPreview,
  dialogReplayLabel,
  focusStorageKey,
  standalone: standaloneProp = false,
  toolbarExtra,
  dialogExtra,
  groupLabel = name => name,
}: Props) {
  const { t } = useLanguage();
  const pagePicker = useCatalogPagePicker();
  const donePicking = useContext(PickingCaseContext);
  const standalone = standaloneProp || pagePicker !== null;
  const viewKey = `cfopCatalogView:${catalogTitle}`;
  const [group, setGroup] = useState(() => readHistoryView<CatalogView>(viewKey).group ?? "");
  const pageSearch = useCatalogSearch();
  const [query, setQuery] = useState(() => pageSearch?.initialQuery ?? readHistoryView<CatalogView>(viewKey).query ?? "");
  const rootRef = useRef<HTMLDivElement>(null);
  const [restored] = useState(() => readHistoryView<CatalogView>(viewKey));
  const [onlyUnmastered, setOnlyUnmastered] = useState(() => restored.unmastered ?? false);
  useEffect(() => {
    // Loại (ZBLL, 1LLL…) do trang cha giữ nên khi quay lại phải báo cho trang cha trước khi ghi.
    if (familyOptions !== null && restored.family && restored.family !== family) onFamily(restored.family);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    writeHistoryView<CatalogView>(viewKey, { group, query, family, unmastered: onlyUnmastered });
  }, [viewKey, group, query, family, onlyUnmastered]);
  const reportQuery = pageSearch?.onQueryChange;
  useEffect(() => reportQuery?.(query), [query, reportQuery]);
  // Danh mục nạp sau khi mở trang nên chỉ trả lại chỗ đọc khi case đã hiện. Neo theo chính case vừa mở, vì hình
  // các case phía trên dựng sau làm chỗ cuộn cũ lệch đi.
  const catalogReady = catalog.length > 0;
  useEffect(() => {
    if (!restored.anchor || !catalogReady || !rootRef.current) return;
    const root = rootRef.current;
    return settlePosition(() => {
      const pane = scrollContainerOf(root);
      const card = Array.from(root.querySelectorAll<HTMLElement>("[data-catalog-case]")).find(node => node.dataset.catalogCase === restored.anchor);
      if (!card) return false;
      const drift = card.getBoundingClientRect().top - (restored.offset ?? 0);
      if (Math.abs(drift) > 2) pane.scrollTo?.({ top: pane.scrollTop + drift, behavior: "instant" });
      return Math.abs(drift) <= 2;
    });
  }, [catalogReady, restored]);
  const [previewCase, setPreviewCase] = useState<CatalogExplorerCase | null>(
    null
  );
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  /** Lấy bản mới nhất của case đang xem, để công thức vừa đổi hiện ngay trong hộp. */
  const livePreviewCase = previewCase
    ? (catalog.find(item => item.family === previewCase.family && item.id === previewCase.id) ?? previewCase)
    : null;
  const [replayToken, setReplayToken] = useState(0);
  const DialogPreview = dialogPreview ?? Preview;
  const [focusSet, setFocusSet] = useState<string[]>(() =>
    focusStorageKey ? readFocusSet(focusStorageKey) : []
  );
  const [focusOpen, setFocusOpen] = useState(false);
  useEffect(() => {
    if (focusStorageKey) writeFocusSet(focusStorageKey, focusSet);
  }, [focusSet, focusStorageKey]);
  const families = useMemo((): CatalogGroupEntry[] => {
    const inFamily = catalog.filter(
      item => family === "all" || item.family === family
    );
    // Xếp theo bộ trước (đúng thứ tự trong danh mục) rồi mới theo tên nhóm, để COLL · AS không tách khỏi COLL · H.
    const familyOrder = Array.from(new Set(inFamily.map(item => item.family)));
    const rankOf = new Map(inFamily.map(item => [item.group, familyOrder.indexOf(item.family)]));
    const names = Array.from(rankOf.keys()).sort(
      (a, b) => rankOf.get(a)! - rankOf.get(b)! || a.localeCompare(b, undefined, { numeric: true })
    );
    return names.map(name => {
      const items = inFamily.filter(item => item.group === name);
      const mastered = items.filter(item =>
        masteredKeys.has(keyOf(item))
      ).length;
      return {
        name,
        mastered,
        total: items.length,
        previewState: items[0]?.state ?? "",
        family: items[0]?.family,
        meta: items[0]?.meta,
        items,
      };
    });
  }, [catalog, family, masteredKeys]);

  const needle = query.trim().toLowerCase();
  const matchesQuery = (item: CatalogExplorerCase) => !needle || matchesCaseQuery(item, needle);
  const isUnmastered = (item: CatalogExplorerCase) =>
    !masteredKeys.has(keyOf(item));

  const focusActive = focusSet.length > 0;
  const inFocus = (item: CatalogExplorerCase) =>
    !focusActive || focusSet.includes(item.group);
  const visibleFamilies = useMemo(
    () =>
      focusActive
        ? families.filter(entry => focusSet.includes(entry.name))
        : families,
    [families, focusActive, focusSet]
  );

  const visibleGroups = useMemo(
    () =>
      visibleFamilies.filter(entry =>
        entry.items.some(
          item => matchesQuery(item) && (!onlyUnmastered || isUnmastered(item))
        )
      ),
    [visibleFamilies, needle, onlyUnmastered]
  );

  const unmasteredCount = useMemo(
    () =>
      catalog.filter(
        item =>
          (family === "all" || item.family === family) &&
          isUnmastered(item) &&
          inFocus(item)
      ).length,
    [catalog, family, masteredKeys, focusActive, focusSet]
  );

  const openGroup = families.find(entry => entry.name === group) ?? null;
  const openGroupCases = openGroup
    ? openGroup.items.filter(
        item => matchesQuery(item) && (!onlyUnmastered || isUnmastered(item))
      )
    : [];

  // Gõ tìm thì hiện luôn case khớp, không bắt mở từng nhóm. Tên trùng khớp đứng đầu.
  const searching = !openGroup && needle !== "";
  const searchMatches = searching
    ? catalog
        .filter(
          item =>
            (family === "all" || item.family === family) &&
            inFocus(item) &&
            matchesQuery(item) &&
            (!onlyUnmastered || isUnmastered(item))
        )
        .sort((a, b) => caseQueryRank(a, needle) - caseQueryRank(b, needle))
    : [];
  const pickable = families.reduce((total, entry) => total + entry.total, 0);
  const flat = Boolean(donePicking) && !searching && pickable > 0 && pickable <= FLAT_PICK_LIMIT;
  const listedCases = searching
    ? searchMatches.slice(0, SEARCH_RESULT_LIMIT)
    : flat
      ? visibleFamilies.flatMap(entry => entry.items.filter(item => !onlyUnmastered || isUnmastered(item)))
      : openGroupCases;

  const pickRandom = () => {
    const candidates = catalog.filter(
      item =>
        (family === "all" || item.family === family) &&
        isUnmastered(item) &&
        matchesQuery(item) &&
        inFocus(item)
    );
    if (candidates.length) {
      onSelect(candidates[Math.floor(Math.random() * candidates.length)]);
      donePicking?.();
    }
  };

  // Bảng không có ô chọn loại (như một bộ Square-1) vẫn nhận `family` cố định: đó không phải bộ lọc người dùng bật.
  const familyFiltered = familyOptions !== null && family !== "all";

  const switchFamily = (next: Family) => {
    onFamily(next);
    setGroup("");
    setSelectedKeys(new Set());
    setSelectionMode(false);
  };

  const openGroupName = (name: string) => {
    setGroup(name);
    setSelectedKeys(new Set());
    setSelectionMode(false);
  };

  const toggleSelected = (catalogCase: CatalogExplorerCase) => {
    const key = keyOf(catalogCase);
    setSelectedKeys(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAllVisible = () =>
    setSelectedKeys(new Set(openGroupCases.map(keyOf)));
  const clearSelection = () => setSelectedKeys(new Set());

  const markSelected = (mastered: boolean) => {
    if (!onMasteredChange || selectedKeys.size === 0) return;
    const next = new Set(masteredKeys);
    for (const key of selectedKeys) {
      if (mastered) next.add(key);
      else next.delete(key);
    }
    onMasteredChange(next);
    setSelectedKeys(new Set());
    setSelectionMode(false);
  };

  const selectCase = (catalogCase: CatalogExplorerCase) => {
    if (rootRef.current) {
      const anchor = keyOf(catalogCase);
      const card = Array.from(rootRef.current.querySelectorAll<HTMLElement>("[data-catalog-case]")).find(node => node.dataset.catalogCase === anchor);
      writeHistoryView<CatalogView>(viewKey, {
        anchor: card ? anchor : "",
        offset: card?.getBoundingClientRect().top ?? 0,
      });
    }
    onSelect(catalogCase);
    setPreviewCase(null);
    donePicking?.();
  };

  const filterControls = (
    <>
          {familyOptions !== null ? (
            <Select
              id="study-catalog-family"
              aria-label={t("study.familySelect")}
              className="sm:w-auto sm:min-w-40"
              buttonClassName="whitespace-nowrap"
              value={family}
              onChange={event => switchFamily(event.target.value)}
            >
              {(familyOptions ?? DEFAULT_FAMILY_OPTIONS).map(option => (
                <option key={option.value} value={option.value}>
                  {option.value === "all" ? t("study.allFamilies") : option.label}
                </option>
              ))}
            </Select>
          ) : null}
          <Button
            type="button"
            variant={onlyUnmastered ? "selected" : "soft"}
            size="sm"
            className="h-10"
            onClick={() => setOnlyUnmastered(value => !value)}
            aria-pressed={onlyUnmastered}
          >
            {onlyUnmastered ? t("study.unmasteredOnly") : t("study.allCases")}
          </Button>
          {focusStorageKey ? (
            <Button
              type="button"
              variant={focusActive ? "selected" : "soft"}
              size="sm"
              className="h-10"
              onClick={() => setFocusOpen(value => !value)}
              aria-pressed={focusActive}
            >
              {focusActive
                ? t("study.focusSetActive", { count: focusSet.length })
                : t("study.focusSet")}
            </Button>
          ) : null}
    </>
  );

  // Không còn gì để hiện thì chỉ luôn lối ra, không bắt người dùng tự tìm xem đang lọc theo gì.
  const resetFilters = () => {
    if (familyFiltered) switchFamily("all");
    setOnlyUnmastered(false);
    setFocusSet([]);
    setFocusOpen(false);
  };
  // Danh mục còn đang tải hoặc tải lỗi thì chưa phải "không khớp bộ lọc"; trang đó tự báo.
  const noMatchNotice = !catalog.length ? null : (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <p className="m-0 text-sm text-muted">{t("study.noCasesMatch")}</p>
      {needle || onlyUnmastered || focusActive || familyFiltered ? (
        <Button
          type="button"
          variant="soft"
          size="sm"
          onClick={() => {
            setQuery("");
            resetFilters();
          }}
        >
          {t("study.clearSearch")}
        </Button>
      ) : null}
    </div>
  );

  const caseList = listedCases.length ? (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
      {listedCases.map(catalogCase => {
        const mastered = masteredKeys.has(keyOf(catalogCase));
        const active =
          selectedCase?.id === catalogCase.id &&
          selectedCase?.family === catalogCase.family;
        const selected = selectedKeys.has(keyOf(catalogCase));
        return (
          <div key={keyOf(catalogCase)} data-catalog-case={keyOf(catalogCase)}>
            <CatalogCaseCard
              catalogCase={catalogCase}
              mastered={mastered}
              active={active}
              selected={selected}
              selectionMode={selectionMode && !searching}
              Preview={Preview}
              replayToken={replayToken}
              onToggleSelected={() => toggleSelected(catalogCase)}
              onPractice={pagePicker !== null ? () => selectCase(catalogCase) : undefined}
              onPreview={() => (donePicking ? selectCase(catalogCase) : setPreviewCase(catalogCase))}
            />
          </div>
        );
      })}
    </div>
  ) : (
    <>
      {noMatchNotice}
      {searching ? pageSearch?.noMatch(query) : null}
    </>
  );

  const summaryCount = (
    <small className="ml-auto text-muted max-sm:hidden sm:ml-2">
      {t("study.catalogSummary", {
        cases: catalog.length,
        groups: visibleFamilies.length,
      })}
    </small>
  );
  const content = (
      <>
      <div ref={rootRef} className={pagePicker !== null ? "px-4 py-4 sm:px-5 lg:px-6 lg:py-5" : "px-4 pb-4 pt-1 sm:px-5 sm:py-4 lg:px-6 lg:pb-6 lg:pt-0"}>
        <SearchFilterBar
          bare
          alwaysCollapse
          leading={pagePicker}
          query={query}
          onQueryChange={value => setQuery(value.slice(0, 80))}
          searchLabel={t("study.searchCases")}
          placeholder={t("study.searchPlaceholder")}
          inputId="study-catalog-search"
          maxLength={80}
          activeCount={
            (familyFiltered ? 1 : 0) + (onlyUnmastered ? 1 : 0) + (focusActive ? 1 : 0)
          }
          onReset={resetFilters}
          sheetContent={
            <div className="flex flex-col gap-3 [&>*]:w-full">
              {filterControls}
              {focusStorageKey && focusOpen ? (
                <CatalogFocusPanel families={families} focusSet={focusSet} setFocusSet={setFocusSet} groupLabel={groupLabel} />
              ) : null}
              {toolbarExtra}
            </div>
          }
          trailing={
            <IconButton
              label={t("study.randomPracticeCount", { count: unmasteredCount })}
              icon={<Dices className="text-base" />}
              onClick={pickRandom}
              disabled={!unmasteredCount}
              className={`${buttonClass("soft", "sm")} h-10 w-10`}
            />
          }
        >
          {filterControls}
        </SearchFilterBar>


        {/* Trang danh mục riêng trên máy tính: lưới case cuộn trong thẻ, trang vẫn vừa một màn hình. */}
        <div>
        {searching ? (
          <div className="mt-3 sm:mt-4">
            {caseList}
            {searchMatches.length > listedCases.length ? (
              <p className="mb-0 mt-3 text-sm text-muted">
                {t("study.searchMore", { shown: listedCases.length, total: searchMatches.length })}
              </p>
            ) : null}
          </div>
        ) : flat ? (
          <div className="mt-3">{caseList}</div>
        ) : openGroup ? (
          <div className="mt-3 sm:mt-4">
            <div className="mb-3 flex flex-wrap items-center gap-2 sm:mb-4">
              <IconButton
                label={t("study.allGroups")}
                icon={<ChevronLeftIcon className="text-base" />}
                onClick={() => openGroupName("")}
                className="inline-flex items-center justify-center rounded-full bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-surface-2"
              />
              <strong className="text-sm">
                {groupLabel(openGroup.name, openGroup.family)} · {openGroup.mastered}/{openGroup.total}
              </strong>
              {onMasteredChange && !donePicking ? (
                <Button
                  type="button"
                  variant={selectionMode ? "selected" : "secondary"}
                  size="sm"
                  aria-pressed={selectionMode}
                  className="ml-auto"
                  onClick={() => {
                    setSelectionMode(value => !value);
                    setSelectedKeys(new Set());
                  }}
                >
                  {selectionMode ? t("study.bulkDone") : t("study.bulkSelect")}
                </Button>
              ) : null}
            </div>
            {selectionMode ? (
              <CatalogBulkBar
                selectedCount={selectedKeys.size}
                total={openGroupCases.length}
                onSelectAll={selectAllVisible}
                onClear={clearSelection}
                onMark={markSelected}
              />
            ) : null}
            {caseList}
          </div>
        ) : !visibleGroups.length && catalog.length ? (
          noMatchNotice
        ) : (
          <CatalogGroupGrid
            groupLabel={groupLabel}
            groups={visibleGroups}
            Preview={Preview}
            onOpenGroup={openGroupName}
          />
        )}
        </div>
      </div>

      <CatalogPreviewDialog
        previewCase={livePreviewCase}
        previewHint={previewHint}
        DialogPreview={DialogPreview}
        replayToken={replayToken}
        canReplay={Boolean(dialogPreview)}
        replayLabel={dialogReplayLabel}
        onClose={() => setPreviewCase(null)}
        onReplay={() => setReplayToken(token => token + 1)}
        onStudy={selectCase}
        extra={dialogExtra}
      />
      </>
  );

  // Trong bảng chọn: chỉ có ô tìm và danh sách, không tiêu đề gập mở.
  if (donePicking) return content;

  // Trong trang Thư viện công thức: thẻ luôn mở, ô chọn bộ công thức đứng đầu hàng tìm kiếm thay cho tiêu đề.
  if (pagePicker !== null) {
    return (
      <section className="rounded-card bg-surface" aria-label={catalogTitle}>
        {content}
      </section>
    );
  }

  return (
    <details className="group rounded-card bg-surface" open={standalone || undefined}>
      <summary onClick={standalone ? event => event.preventDefault() : undefined} className={`flex list-none ${standalone ? "cursor-default" : "cursor-pointer"} items-center gap-2 rounded-t-card px-4 py-3.5 text-sm sm:px-5 sm:py-4 lg:px-6 lg:py-5 lg:text-lg font-semibold text-ink transition hover:text-primary [&::-webkit-details-marker]:hidden`}>
        {standalone ? null : (
          <ChevronRight
            className="text-base text-muted transition-transform group-open:rotate-90"
            aria-hidden="true"
          />
        )}
        <span>{catalogTitle}</span>
        {summaryCount}
      </summary>
      {content}
    </details>
  );
}
