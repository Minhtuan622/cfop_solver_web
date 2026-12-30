import { Link, useSearch } from "wouter";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { toastWithUndo } from "@/lib/toastWithUndo";
import { FilePicker } from "@/components/common/FilePicker";
import { copyText } from "@/lib/copyText";
import { formatDate, formatNumber, formatTime, localeOf } from "@/lib/locale";
import { formatShortSolveResult } from "@/lib/formatShortSolveTime";
import { solveRowNames } from "@/features/history/lib/rowNames";
import { toast } from "sonner";
import { SOLVE_HISTORY_RESTORED_EVENT } from "@/lib/solveHistoryEvents";
import { Copy, Download, FileDown, FileUp, Flag, Layers, Tag, Trash2 } from "@/components/ui/Icon";
import { BulkTagDialog } from "@/features/history/components/BulkTagDialog";
import { BulkPenaltyDialog } from "@/features/history/components/BulkPenaltyDialog";
import { selectionSummary } from "@/features/history/lib/selectionSummary";
import { solveListText } from "@/features/history/lib/solveText";
import { BulkSessionDialog } from "@/features/history/components/BulkSessionDialog";
import { SOLVE_HISTORY_LIMIT } from "@shared/solveHistoryLimits";
import { PageOptions, type PageLayoutOptions } from "@/components/common/PageOptions";
import { useLayoutPrefs, type BlockDef } from "@/lib/layoutPrefs";
import { useDeskLayout, type DeskColumn, type DeskPanelDef } from "@/lib/deskLayout";
import { DeskLayout, type DeskPanel } from "@/components/common/DeskLayout";
import { recordMarks } from "@/features/history/lib/recordMarks";
import { statsScope } from "@/features/history/lib/statsScope";
import { averagesAt, averagesByEntry, behindBest } from "@/features/history/lib/averagesAt";
import { deleteSolveHistoryMany, tagSolveHistoryMany, setSolvePenalties, setSolveSessions, restoreSolveHistory, exportSolveHistory, exportCstimerSolveHistory, importSolveHistory, importCstimerSolveHistory, isFmcEntry, readSolveHistory, type SolveHistoryEntry, type SolvePenalty, updateSolveHistory, SolveHistoryStorageError } from "@/lib/solveHistory";
import { formatShortSolveTime } from "@/lib/formatShortSolveTime";
import { EmptyState, IconButton, Switch, pageContainerClass } from "@/components/ui/StudioUI";
import { Sheet } from "@/components/ui/Sheet";
import { PageHeader } from "@/components/ui/StudioUI";
import { normalizeTimerEventId, timerEventLabel } from "@/lib/timerEvents";
import { useDesk } from "@/lib/useDesk";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { useSolveReplay } from "@/features/timer/lib/useSolveReplay";
import { Checkbox } from "@/components/ui/Checkbox";
import { readCubes, restoreCubes } from "@/lib/cubes";
import { videoSolvePreviewHref } from "@/lib/videoSolveLink";
import { DEFAULT_SESSION_ID, readSessions, readStoredSessions, restoreSessions } from "@/lib/solveSessions";
import { useCloudStateVersion } from "@/lib/useCloudStateVersion";
import { useLanguage } from "@/contexts/LanguageContext";
import { downloadFile as saveFile } from "@/lib/browserDownload";
import { useCallback, useEffect, useMemo, useRef, useState, type UIEvent } from "react";
import { Button, buttonClass } from "@/components/ui/Button";
import { NextAo5EstimateView } from "@/features/history/components/NextAo5EstimateView";
import { OptionsGroup, OptionsRow } from "@/components/common/OptionsSheet";
import {
  ConfirmDeleteDialog,
  HISTORY_PAGE_SIZE,
  HistoryEmptyState,
  HistoryFilters,
  HistoryPhaseTrendChart,
  HistoryBento,
  HistorySolveDetail,
  HistorySolveRow,
  groupSolvesByDay,
  isSameDay,
  localDayKey,
  SolveEditDialog,
  filterHistory,
  historyCsv,
  historyTags,
  historyTrend,
  importSharedText,
  phaseTrend,
  takeSharedFile,
  useSolveEditor,
  validTimes,
  type HistoryFilter,
} from "@/features/history";
import { deleteWithUndo } from "@/features/history/lib/deleteWithUndo";
import { ListNotice } from "@/features/history/components/ListNotice";
import { backupSize, missingFromBackup } from "@/features/history/lib/backup";
import { readViewState, writeViewState } from "@/features/history/lib/viewState";

const PHONE_PREVIEW_COUNT = 5;
const NO_FILTER: HistoryFilter = { query: "", tag: "all", eventFilter: "all", sessionFilter: "all", rangeDays: "all" };

const HISTORY_PRESETS = ["focus", "balanced"] as const;
const HISTORY_LAYOUT_BLOCKS: readonly BlockDef[] = [
  { id: "summary", presets: ["balanced", "analysis"] },
  { id: "list", presets: ["focus", "balanced", "analysis"] },
  { id: "phase", presets: ["balanced", "analysis"] },
  { id: "detail", presets: ["focus", "balanced", "analysis"] },
];

/** Điện thoại mở trang là để xem lượt giải: danh sách đứng trước các ô số liệu. */
const HISTORY_PHONE_BLOCKS: readonly BlockDef[] = [...HISTORY_LAYOUT_BLOCKS].sort((left, right) => Number(right.id === "list") - Number(left.id === "list"));

const HISTORY_DESK_PANELS: readonly DeskPanelDef[] = [
  { id: "summary" },
  { id: "phase" },
  { id: "list", locked: true },
  // Chi tiết lượt giải: mặc định mở trong hộp riêng; người dùng có thể đặt nó thành một cột trên trang.
  { id: "detail", hidden: true },
];
const HISTORY_DESK_DEFAULT: readonly DeskColumn[] = [
  { span: 7, ids: ["summary"] },
  { span: 5, ids: ["phase", "list", "detail"] },
];

export default function History() {
  const params = new URLSearchParams(useSearch());
  if (params.get("view") === "ao5" && !params.has("backup") && !params.has("shared")) return <NextAo5EstimateView />;
  return <HistoryDashboard />;
}

function HistoryDashboard() {
  const { language, t } = useLanguage();
  const numberLocale = localeOf(language);
  const [entries, setEntries] = useState<SolveHistoryEntry[]>(() =>
    readSolveHistory()
  );
  const [sessions, setSessions] = useState(() => readSessions());
  // Dữ liệu cloud về sau khi trang đã mở: đọc lại lượt và phiên cùng nhau,
  // tránh coi lượt của phiên vừa đồng bộ là phiên Mặc định.
  const cloudVersion = useCloudStateVersion();
  useEffect(() => {
    if (cloudVersion > 0) {
      setEntries(readSolveHistory());
      setSessions(readSessions());
    }
  }, [cloudVersion]);
  // Hoàn tác xoá bấm từ thông báo của trang khác: đọc lại để lượt khôi phục hiện ra.
  useEffect(() => {
    const onRestored = () => setEntries(readSolveHistory());
    window.addEventListener(SOLVE_HISTORY_RESTORED_EVENT, onRestored);
    return () => window.removeEventListener(SOLVE_HISTORY_RESTORED_EVENT, onRestored);
  }, []);
  const [restored] = useState(readViewState);
  const [filter, setFilter] = useState<HistoryFilter>(() => restored.filter ?? NO_FILTER);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  // Phím "/" nhảy vào ô tìm, như nhiều trang khác; không bắt khi đang gõ ở ô nhập khác.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      const search = document.getElementById("history-search");
      if (!search) return;
      event.preventDefault();
      search.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const editor = useSolveEditor({
    onSaved: setEntries,
    invalidSolutionMessage: t("history.invalidSolution"),
  });
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkTagOpen, setBulkTagOpen] = useState(false);
  const [bulkPenaltyOpen, setBulkPenaltyOpen] = useState(false);
  const [bulkSessionOpen, setBulkSessionOpen] = useState(false);
  const [importError, setImportError] = useState("");
  const [cstimerMessage, setCstimerMessage] = useState("");
  /** Tệp chia sẻ vào không nhận được: kèm nút mở lại trình chọn tệp. */
  const [pickAgain, setPickAgain] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const cstimerFileRef = useRef<HTMLInputElement>(null);
  const tags = useMemo(() => historyTags(entries), [entries]);
  // Nhãn PB tính trên cả lịch sử (không theo bộ lọc), để lọc không làm đổi lượt nào là kỷ lục.
  const historicalAverages = useMemo(() => averagesByEntry(entries), [entries]);
  const marks = useMemo(() => recordMarks(entries, historicalAverages), [entries, historicalAverages]);
  const filtered = useMemo(
    () => filterHistory(entries, filter, sessions, Date.now(), id => marks.has(id)),
    [entries, filter, sessions, marks]
  );

  /** Ngày đang lọc từ lịch luyện tập (YYYY-MM-DD theo giờ máy); chỉ danh sách bên dưới lọc theo, các thẻ thống kê vẫn tính theo bộ lọc chung. */
  const [dayFilter, setDayFilter] = useState<string | null>(restored.dayFilter ?? null);
  const listed = useMemo(
    () => (dayFilter ? filtered.filter(entry => localDayKey(entry.createdAt) === dayFilter) : filtered),
    [filtered, dayFilter]
  );
  // Nhiều loại Rubik trong danh sách: số liệu chỉ tính cho một loại, trộn 6x6 với 3x3 thì trung bình vô nghĩa.
  const scope = useMemo(() => statsScope(filtered), [filtered]);
  const statsEntries = scope?.entries ?? filtered;
  const valid = useMemo(() => validTimes(statsEntries), [statsEntries]);
  const chart = useMemo(() => historyTrend(statsEntries, historicalAverages), [statsEntries, historicalAverages]);
  const phaseChart = useMemo(() => phaseTrend(statsEntries), [statsEntries]);
  const [visibleCount, setVisibleCount] = useState(restored.visibleCount ?? HISTORY_PAGE_SIZE);
  const desktop = useMediaQuery("(min-width: 1024px)");
  /** Máy tính dùng chuột: bảng tổng quan và danh sách nằm hai cột, mỗi cột tự cuộn, chi tiết lượt giải mở trong hộp riêng. */
  const desk = useDesk();
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const layoutPrefs = useLayoutPrefs("history", desktop ? HISTORY_LAYOUT_BLOCKS : HISTORY_PHONE_BLOCKS);
  /** Điện thoại: chỉ hiện vài lượt gần nhất, ai cần xem đủ thì bấm mở. Bộ lọc cũng gập lại. */
  const [listOpen, setListOpen] = useState(restored.listOpen ?? false);
  useEffect(() => {
    writeViewState({ filter, dayFilter, visibleCount, listOpen });
  }, [filter, dayFilter, visibleCount, listOpen]);
  const paneScrollTimer = useRef(0);
  const restorePaneScroll = useCallback((pane: HTMLDivElement | null) => {
    if (pane && restored.paneScroll) pane.scrollTop = restored.paneScroll;
  }, [restored]);
  const rememberPaneScroll = (event: UIEvent<HTMLDivElement>) => {
    const top = event.currentTarget.scrollTop;
    window.clearTimeout(paneScrollTimer.current);
    paneScrollTimer.current = window.setTimeout(() => writeViewState({ paneScroll: top }), 150);
  };
  // Rời trang trước khi kịp ghi thì bỏ, để không ghi nhầm vào mục lịch sử của trang mới.
  useEffect(() => () => window.clearTimeout(paneScrollTimer.current), []);
  // Liên kết "Sao lưu và khôi phục" ở Cài đặt mở sẵn bảng có các nút Nhập / Xuất.
  const historySearch = useSearch();
  const [toolsOpen, setToolsOpenState] = useState(() => new URLSearchParams(historySearch).has("backup"));
  // Đi từ liên kết sao lưu thì đưa focus thẳng tới vùng Nhập / Xuất; bấm "Tùy chọn" thì giữ như cũ.
  const backupIntent = useRef(new URLSearchParams(historySearch).has("backup"));
  useEffect(() => {
    if (new URLSearchParams(historySearch).has("backup")) {
      backupIntent.current = true;
      setToolsOpenState(true);
    }
  }, [historySearch]);
  const focusTransfer = useCallback((node: HTMLElement | null) => {
    if (!node || !backupIntent.current) return;
    // Chờ hộp thoại đặt focus mặc định xong rồi mới chuyển.
    window.setTimeout(() => {
      if (!node.isConnected) return;
      backupIntent.current = false;
      node.focus({ preventScroll: true });
      node.scrollIntoView?.({ block: "nearest" });
    }, 60);
  }, []);
  const setToolsOpen = (open: boolean) => {
    setToolsOpenState(open);
    // Remove the consumed intent so selecting the backup shortcut again reopens it.
    if (!open) {
      const url = new URL(window.location.href);
      if (url.searchParams.has("backup")) {
        url.searchParams.delete("backup");
        window.history.replaceState(window.history.state, "", url);
      }
    }
  };
  // Trên máy tính, ô Chi tiết chỉ dùng cho bố cục tự do; ẩn/hiện chung không áp vào nó.
  const deskLayout = useDeskLayout("history", HISTORY_DESK_PANELS, HISTORY_DESK_DEFAULT, id =>
    id === "detail" ? true : layoutPrefs.isVisible(id)
  );
  const deskDetail = deskLayout.custom && deskLayout.layout.columns.some(column => column.ids.includes("detail"));
  // Opening a row follows the rendered detail panel, not the breakpoint alone.
  // A wide touch tablet with the panel hidden must still be able to open details.
  const inlineDetail = desktop && !desk && layoutPrefs.isVisible("detail");
  const sidebarDetail = inlineDetail || deskDetail;
  const [selectMode, setSelectMode] = useState(false);
  const collapsed = phone && !listOpen;
  const visibleEntries = listed.slice(0, collapsed ? PHONE_PREVIEW_COUNT : visibleCount);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const detailOpener = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (sidebarDetail) setSheetOpen(false);
  }, [sidebarDetail]);
  const { openReplay, openAnalysis, dialogs: replayDialogs } = useSolveReplay();
  const groups = useMemo(() => groupSolvesByDay(visibleEntries), [visibleEntries]);
  const activeItem =
    listed.find(item => item.id === activeId) ?? (sidebarDetail ? listed[0] : undefined);
  const activeAverages = useMemo(() => (activeItem ? averagesAt(entries, activeItem) : null), [entries, activeItem]);
  const activeBehindPb = useMemo(() => (activeItem ? behindBest(entries, activeItem) : null), [entries, activeItem]);
  // Esc bỏ chọn; đang mở hộp thoại hay menu thì Esc là để đóng chúng.
  const hasSelection = selectedIds.size > 0;
  useEffect(() => {
    if (!hasSelection) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]')) return;
      setSelectedIds(new Set());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hasSelection]);
  const openSolve = (item: SolveHistoryEntry, opener: HTMLButtonElement) => {
    setActiveId(item.id);
    if (!sidebarDetail) {
      detailOpener.current = opener;
      setSheetOpen(true);
    }
  };
  const groupLabel = (time: number) => {
    const now = Date.now();
    if (isSameDay(time, now)) return t("history.today");
    if (isSameDay(time, now - 86_400_000)) return t("history.yesterday");
    return formatDate(time, localeOf(language), {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };
  const showEvent =
    filter.eventFilter === "all" &&
    new Set(listed.map(item => normalizeTimerEventId(item.eventId))).size > 1;
  const allSelected =
    listed.length > 0 && listed.every(item => selectedIds.has(item.id));
  const filterParts = [
    filter.query.trim() ? `“${filter.query.trim()}”` : "",
    filter.rangeDays && filter.rangeDays !== "all" ? (filter.rangeDays === 365 ? t("history.rangeYear") : t("history.rangeDays", { days: filter.rangeDays })) : "",
    filter.eventFilter !== "all" ? timerEventLabel(filter.eventFilter, language) : "",
    filter.sessionFilter && filter.sessionFilter !== "all" ? sessions.find(session => session.id === filter.sessionFilter)?.name ?? t("timer.session.default") : "",
    filter.tag !== "all" ? `#${filter.tag}` : "",
  ].filter(Boolean);
  const changeFilter = (patch: Partial<HistoryFilter>) => {
    setFilter(current => ({ ...current, ...patch }));
    setVisibleCount(HISTORY_PAGE_SIZE);
  };
  const saveHistoryChange = (save: () => SolveHistoryEntry[]) => {
    try {
      setEntries(save());
      return true;
    } catch (error) {
      if (!(error instanceof SolveHistoryStorageError)) throw error;
      toast.error(t("timer.historySaveFailed"));
      return false;
    }
  };
  const updatePenalty = (entry: SolveHistoryEntry, penalty: Exclude<SolvePenalty, "none">) =>
    saveHistoryChange(() =>
      updateSolveHistory(entry.id, {
        penalty: entry.penalty === penalty ? "none" : penalty,
      })
    );
  const listHeading = useRef<HTMLHeadingElement>(null);
  const removeSolve = (entry: SolveHistoryEntry) => {
    if (!deleteWithUndo(entry, setEntries, t)) return;
    // Hàng vừa mở chi tiết đã biến mất: đóng ngăn xong thì focus về tiêu đề danh sách thay vì rơi ra ngoài.
    window.setTimeout(() => {
      if (!document.activeElement || document.activeElement === document.body) listHeading.current?.focus();
    }, 250);
    setSelectedIds(current => new Set(Array.from(current).filter(id => id !== entry.id)));
  };
  const lastChecked = useRef<string | null>(null);
  // Bỏ chọn hết thì quên mốc, để Shift sau đó không chọn cả dải cũ.
  useEffect(() => {
    if (!hasSelection) lastChecked.current = null;
  }, [hasSelection]);
  const toggleSelected = (id: string, range = false) => {
    const from = range ? listed.findIndex(entry => entry.id === lastChecked.current) : -1;
    const to = listed.findIndex(entry => entry.id === id);
    lastChecked.current = id;
    setSelectedIds(current => {
      const next = new Set(current);
      const select = !next.has(id);
      const ids = from >= 0 && to >= 0 ? listed.slice(Math.min(from, to), Math.max(from, to) + 1).map(entry => entry.id) : [id];
      for (const item of ids) {
        if (select) next.add(item);
        else next.delete(item);
      }
      return next;
    });
  };
  /** Lượt đang chọn nhưng bộ lọc hiện tại không còn hiện: phải nói rõ trước khi xuất, sửa hay xóa. */
  const hiddenSelected = useMemo(() => {
    if (!selectedIds.size) return 0;
    const shown = new Set(listed.map(entry => entry.id));
    return Array.from(selectedIds).filter(id => !shown.has(id)).length;
  }, [listed, selectedIds]);
  const hiddenSelectedNote = hiddenSelected ? t("history.selectedOutside", { count: hiddenSelected }) : "";
  /** Tên riêng cho ô chọn và menu ⋯ của từng hàng; trùng nhau thì thêm ngày, vẫn trùng thì thêm số thứ tự. */
  const rowNames = useMemo(() => {
    const locale = localeOf(language);
    const names = solveRowNames(visibleEntries, entry => [
      formatShortSolveResult(entry),
      formatTime(entry.createdAt, locale, { hour: "2-digit", minute: "2-digit" }),
      timerEventLabel(normalizeTimerEventId(entry.eventId), language),
    ].join(", "), entry => formatDate(entry.createdAt, locale, { day: "2-digit", month: "2-digit" }));
    return names;
  }, [visibleEntries, language]);
  const clearSelection = () => setSelectedIds(new Set());
  const toggleVisible = () =>
    setSelectedIds(current => {
      const next = new Set(current);
      if (allSelected) listed.forEach(entry => next.delete(entry.id));
      else listed.forEach(entry => next.add(entry.id));
      return next;
    });
  const summary = useMemo(() => selectionSummary(entries.filter(entry => selectedIds.has(entry.id))), [entries, selectedIds]);
  const summaryText = summary
    ? [
        t("history.selection.summary", { mean: formatShortSolveTime(summary.mean), best: formatShortSolveTime(summary.best) }),
        summary.dnf ? `DNF ${summary.dnf}` : "",
      ].filter(Boolean).join(" · ")
    : "";
  const copySelected = () => {
    const text = solveListText(entries.filter(entry => selectedIds.has(entry.id)), summaryText);
    void copyText(text).then(ok => toast(ok ? t("history.copiedMany", { count: selectedIds.size }) : t("history.copyFailed")));
  };
  /** Đang chọn lượt nào thì CSV chỉ xuất các lượt đó; không thì xuất theo bộ lọc. */
  const exportedEntries = selectedIds.size ? entries.filter(entry => selectedIds.has(entry.id)) : filtered;
  const exportCsv = () =>
    saveFile(
      "cfop-solve-history.csv",
      "text/csv;charset=utf-8",
      historyCsv(exportedEntries, entries),
    );
  const selectionSessions = useMemo(() => {
    const events = new Set(entries.filter(entry => selectedIds.has(entry.id)).map(entry => normalizeTimerEventId(entry.eventId)));
    return sessions.filter(session => events.has(session.eventId));
  }, [entries, selectedIds, sessions]);
  const applyBulkSession = (sessionId: string) => {
    const session = sessions.find(item => item.id === sessionId);
    const target = sessionId === DEFAULT_SESSION_ID ? undefined : sessionId;
    const before = new Map(
      entries
        .filter(entry => selectedIds.has(entry.id) && entry.sessionId !== target && (!session || normalizeTimerEventId(entry.eventId) === session.eventId))
        .map(entry => [entry.id, entry.sessionId])
    );
    if (!before.size) {
      toast(t("history.bulkSession.none"));
      return;
    }
    if (!saveHistoryChange(() => setSolveSessions(new Map(Array.from(before.keys(), id => [id, target]))))) return;
    toastWithUndo(t, t("history.bulkSession.done", { count: before.size }), () => saveHistoryChange(() => setSolveSessions(before)));
  };
  const applyBulkPenalty = (penalty: SolvePenalty) => {
    // Lượt FMC tính bằng số nước, cộng 2 giây thành cộng 2 nước vào thống kê: bỏ qua khi đặt +2.
    const before = new Map(entries.filter(entry => selectedIds.has(entry.id) && entry.penalty !== penalty && !(penalty === "+2" && isFmcEntry(entry))).map(entry => [entry.id, entry.penalty]));
    if (!before.size) {
      toast(t("history.bulkPenalty.none"));
      return;
    }
    if (!saveHistoryChange(() => setSolvePenalties(new Map(Array.from(before.keys(), id => [id, penalty]))))) return;
    toastWithUndo(t, t("history.bulkPenalty.done", { count: before.size }), () => saveHistoryChange(() => setSolvePenalties(before)));
  };
  const [pendingRestore, setPendingRestore] = useState<{ payload: unknown; missing: number; total: number } | null>(null);
  const restoreBackup = (payload: unknown) => {
    try {
      setEntries(importSolveHistory(payload));
      restoreSessions((payload as { sessions?: unknown } | null)?.sessions);
      setSessions(readSessions());
      restoreCubes((payload as { cubes?: unknown } | null)?.cubes);
      setSelectedIds(new Set());
      setImportError("");
      setCstimerMessage(t("history.restored", { count: readSolveHistory().length }));
    } catch (error) {
      setImportError(t(error instanceof SolveHistoryStorageError ? "timer.historySaveFailed" : "history.importFailed"));
    }
  };
  const onImport = async (file: File) => {
    setPickAgain(false);
    try {
      const payload: unknown = JSON.parse(await file.text());
      // Khôi phục là thay cả lịch sử: file cũ hơn thì hỏi trước khi bỏ các lượt nó không có.
      const missing = missingFromBackup(entries, payload);
      if (missing) setPendingRestore({ payload, missing, total: backupSize(payload) });
      else restoreBackup(payload);
    } catch {
      setImportError(t("history.importFailed"));
    }
  };
  const onImportCstimer = async (file: File) => {
    setPickAgain(false);
    try {
      const payload = JSON.parse(await file.text());
      const summary = importCstimerSolveHistory(payload);
      setEntries(readSolveHistory());
      setSelectedIds(new Set());
      setImportError("");
      setCstimerMessage(
        t("history.cstimerImported", {
          count: summary.imported,
          sessions: summary.sessions,
          dupes: summary.duplicates,
          skipped: summary.skippedSessions,
          invalid: summary.invalidSolves,
          truncated: summary.truncated,
        }),
      );
    } catch (error) {
      setImportError(t(error instanceof SolveHistoryStorageError ? "timer.historySaveFailed" : "history.cstimerFailed"));
      setCstimerMessage("");
    }
  };
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shared = params.get("shared");
    if (!shared) return;
    window.history.replaceState(null, "", window.location.pathname);
    if (shared === "failed") {
      setImportError(t("history.sharedFailed"));
      setPickAgain(true);
      return;
    }
    void takeSharedFile().then(text => {
      if (text === null) {
        setImportError(t("history.sharedMissing"));
        setPickAgain(true);
        return;
      }
      try {
        const summary = importSharedText(text);
        setEntries(readSolveHistory());
        setSelectedIds(new Set());
        setImportError("");
        setCstimerMessage(
          t("history.cstimerImported", {
            count: summary.imported,
            sessions: summary.sessions,
            dupes: summary.duplicates,
            skipped: summary.skippedSessions,
            invalid: summary.invalidSolves,
            truncated: summary.truncated,
          }),
        );
      } catch (error) {
        setImportError(t(error instanceof SolveHistoryStorageError ? "timer.historySaveFailed" : "history.sharedNotCstimer"));
      }
    });
    // Runs once for the visit that arrived from the share sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const onExportJson = () =>
    saveFile(
      "cfop-solve-history.json",
      "application/json",
      JSON.stringify({ ...exportSolveHistory(), sessions: readSessions(), cubes: readCubes() }, null, 2)
    );
  const onExportCstimer = () => {
    saveFile(
      "cfop-solve-history-cstimer.json",
      "application/json",
      JSON.stringify(exportCstimerSolveHistory(), null, 2),
    );
  };

  const storedSessions = readStoredSessions();
  const detail = activeItem ? (
    <HistorySolveDetail
      item={activeItem}
      onPenalty={updatePenalty}
      onEdit={item => {
        // Đóng ngăn chi tiết trước để hộp sửa không chồng lên một hộp thoại khác.
        setSheetOpen(false);
        editor.open(item);
      }}
      onDelete={removeSolve}
      onReplay={item => void openReplay(item)}
      onAnalyze={openAnalysis}
      peers={filtered}
      sessions={storedSessions}
      averages={activeAverages}
      behindPb={activeBehindPb}
      videoPreviewHref={videoSolvePreviewHref(activeItem, storedSessions)}
    />
  ) : (
    <EmptyState compact title={t("history.detail.empty")} />
  );

  const summaryBlock = (
    <div key="summary">
      {scope ? (
        <p className="mb-3 mt-0 px-1 text-xs text-muted">
          {t("history.statsScope", { event: timerEventLabel(scope.event, language) })}
        </p>
      ) : null}
      <HistoryBento
        filtered={statsEntries}
        calendarEntries={filtered}
        phaseSessions={storedSessions}
        valid={valid}
        chart={chart}
        narrow={desk}
        onShowDay={key => {
          setDayFilter(key);
          setVisibleCount(HISTORY_PAGE_SIZE);
          setListOpen(true);
          window.requestAnimationFrame(() => document.getElementById("history-list-heading")?.scrollIntoView({ behavior: "smooth", block: "start" }));
        }}
      />
    </div>
  );
  const historyLayout: PageLayoutOptions = {
    desk: deskLayout,
    title: t("history.layout.title"),
    preset: layoutPrefs.layout.preset,
    presets: HISTORY_PRESETS,
    blocks: layoutPrefs.orderedDefs
        .filter(def => def.id !== "detail")
        .map(def => ({ id: def.id, label: t(`history.layout.${def.id}`), visible: layoutPrefs.isVisible(def.id), locked: def.id === "list" })),
    extraToggles: [{ id: "detail", label: t("history.layout.detail"), visible: layoutPrefs.isVisible("detail") }],
    onPreset: layoutPrefs.setPreset,
    onToggle: layoutPrefs.setVisible,
    onReorder: layoutPrefs.setOrder,
    onReset: layoutPrefs.reset,
    custom: layoutPrefs.custom,
    device: layoutPrefs.device,
  };
  const bulkActions = (
    <div className={cn("flex items-center gap-1", !selectedIds.size && "hidden")}>
      <IconButton
        label={t("history.bulkPenalty.title")}
        icon={<Flag className="text-base" />}
        disabled={!selectedIds.size}
        onClick={() => {
          setToolsOpen(false);
          setBulkPenaltyOpen(true);
        }}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink transition hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-40"
      />
      <IconButton
        label={t("history.copySelected")}
        icon={<Copy className="text-base" />}
        disabled={!selectedIds.size}
        onClick={() => {
          setToolsOpen(false);
          copySelected();
        }}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink transition hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-40"
      />
      {selectionSessions.length ? (
        <IconButton
          label={t("history.bulkSession.title")}
          icon={<Layers className="text-base" />}
          disabled={!selectedIds.size}
          onClick={() => {
            setToolsOpen(false);
            setBulkSessionOpen(true);
          }}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink transition hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-40"
        />
      ) : null}
      <IconButton
        label={t("history.bulkTag.title")}
        icon={<Tag className="text-base" />}
        disabled={!selectedIds.size}
        onClick={() => {
          setToolsOpen(false);
          setBulkTagOpen(true);
        }}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink transition hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-40"
      />
      <IconButton
        label={t("history.deleteSelected")}
        icon={<Trash2 className="text-base" />}
        disabled={!selectedIds.size}
        onClick={() => {
          setToolsOpen(false);
          setBulkDeleteOpen(true);
        }}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-danger transition hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-40"
      />
    </div>
  );
  const historyOptions = (
    <>
        <div className="flex flex-col gap-5 sm:hidden">
        <OptionsGroup title={t("history.options.filter")}>
          <HistoryFilters filter={filter} tags={tags} sessions={sessions} onChange={changeFilter} inSheet />
        </OptionsGroup>
        {listed.length ? (
          <OptionsGroup title={t("history.options.select")}>
            <div className="rounded-panel bg-surface-2 px-3.5 py-3">
              <Switch
                id="history-select-mode"
                checked={selectMode}
                onChange={on => {
                  setSelectMode(on);
                  if (!on) setSelectedIds(new Set());
                }}
                label={t("history.options.selectMode")}
              />
            </div>
            {selectMode ? (
              <div className="flex items-center justify-between gap-2 rounded-panel bg-surface-2 px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <Checkbox checked={allSelected} onChange={toggleVisible} ariaLabel={t("history.selectFiltered", { count: listed.length })} />
                  <span className="text-sm text-ink">
                    {selectedIds.size ? t("history.selectedCount", { count: selectedIds.size }) : t("history.selectFiltered", { count: listed.length })}
                    {summaryText ? <span className="block text-xs tabular-nums text-muted">{summaryText}</span> : null}
                    {hiddenSelectedNote ? <span className="block text-xs text-warning">{hiddenSelectedNote}</span> : null}
                  </span>
                </div>
                {bulkActions}
              </div>
            ) : null}
          </OptionsGroup>
        ) : null}
        </div>
        <div ref={focusTransfer} tabIndex={-1} role="group" aria-label={t("history.transferMenu")} className="rounded-panel focus-visible:ring-4 focus-visible:ring-primary/20">
        <OptionsGroup title={t("history.transferMenu")}>
          <OptionsRow icon={<FileUp aria-hidden="true" />} label={t("history.importJson")} onClick={() => { setToolsOpen(false); fileRef.current?.click(); }} />
          <OptionsRow icon={<FileUp aria-hidden="true" />} label={t("history.importCstimer")} onClick={() => { setToolsOpen(false); cstimerFileRef.current?.click(); }} />
          <OptionsRow icon={<FileDown aria-hidden="true" />} label={t("history.exportJson")} onClick={() => { setToolsOpen(false); onExportJson(); }} />
          <OptionsRow icon={<FileDown aria-hidden="true" />} label={t("history.exportCstimer")} onClick={() => { setToolsOpen(false); onExportCstimer(); }} />
          <OptionsRow icon={<Download aria-hidden="true" />} label={selectedIds.size ? t("history.exportCsvSelected", { count: exportedEntries.length }) : filtered.length < entries.length ? t("history.exportCsvFiltered", { count: filtered.length }) : t("history.exportCsv")} onClick={() => { setToolsOpen(false); exportCsv(); }} />
          <p className="m-0 px-1 text-xs text-muted">
            {t("history.storageNote", { count: formatNumber(entries.length, numberLocale), limit: formatNumber(SOLVE_HISTORY_LIMIT, numberLocale) })}
          </p>
          {entries.length >= SOLVE_HISTORY_LIMIT * 0.9 ? (
            <p className="m-0 px-1 text-xs text-warning">{t("history.storageNearLimit")}</p>
          ) : null}
        </OptionsGroup>
        </div>
    </>
  );
  // Chưa có lượt nào ghi nhịp từng nước thì không chiếm chỗ.
  const phaseBlock = phaseChart.length === 0 ? null : (
    <div key="phase">
      <HistoryPhaseTrendChart rows={phaseChart} />
    </div>
  );
  const listBlock = (
                <div key="list" className="grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] items-start gap-4 lg:gap-6">
            <section
              aria-labelledby="history-list-heading"
              className={inlineDetail ? "col-span-12 lg:col-span-8" : "col-span-12"}
            >
              <div className="mb-3 flex items-center justify-between gap-2 px-2">
                <h2 ref={listHeading} tabIndex={-1} id="history-list-heading" className="m-0 font-display text-xl font-bold tracking-tight text-ink max-sm:text-lg">
                  {t("history.listLabel")}{" "}
                  <span className="ml-1 text-base font-semibold tabular-nums text-muted">{listed.length}</span>
                </h2>
                <div className="flex items-center gap-2">
                  <PageOptions layout={historyLayout} open={toolsOpen} onOpenChange={setToolsOpen}>
                    {historyOptions}
                  </PageOptions>
                </div>
              </div>
              {dayFilter ? (
                <ListNotice
                  text={t("history.dayFilter", { date: `${dayFilter.slice(8, 10)}/${dayFilter.slice(5, 7)}/${dayFilter.slice(0, 4)}` })}
                  clearLabel={t("history.dayFilterClear")}
                  onClear={() => setDayFilter(null)}
                />
              ) : null}
              {/* Điện thoại để bộ lọc trong bảng Tùy chọn, nên đóng bảng rồi vẫn phải thấy mình đang lọc gì. */}
              {filterParts.length ? (
                <ListNotice
                  className="sm:hidden"
                  text={t("history.filtering", { filters: filterParts.join(" · ") })}
                  clearLabel={t("history.clearFilters")}
                  onClear={() => changeFilter(NO_FILTER)}
                />
              ) : null}
              {phone && selectedIds.size ? (
                <div className="sticky top-2 z-10 mb-2 flex flex-wrap items-center justify-between gap-2 rounded-panel bg-surface px-3 py-2 sm:hidden">
                  <span className="text-sm text-ink">{t("history.selectedCount", { count: selectedIds.size })}</span>
                  <Button variant="soft" size="sm" type="button" onClick={clearSelection}>{t("history.clearSelection")}</Button>
                  {bulkActions}
                  {hiddenSelectedNote ? <span className="w-full text-xs text-warning">{hiddenSelectedNote}</span> : null}
                </div>
              ) : null}
              <div id="history-tools" className="max-sm:hidden">
              <HistoryFilters filter={filter} tags={tags} sessions={sessions} onChange={changeFilter} />
              {listed.length ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-2">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={allSelected}
                      onChange={toggleVisible}
                      ariaLabel={t("history.selectFiltered", { count: listed.length })}
                    />
                    <span className="text-sm text-muted">
                      {selectedIds.size ? t("history.selectedCount", { count: selectedIds.size }) : t("history.selectFiltered", { count: listed.length })}
                      {summaryText ? <span className="ml-2 text-xs tabular-nums" role="status">{summaryText}</span> : null}
                      {hiddenSelectedNote ? <span className="ml-2 text-xs text-warning" role="status">{hiddenSelectedNote}</span> : null}
                    </span>
                    {selectedIds.size ? (
                      <Button variant="soft" size="sm" type="button" onClick={clearSelection}>{t("history.clearSelection")}</Button>
                    ) : null}
                  </div>
                  {bulkActions}
                </div>
              ) : null}
              </div>

              {listed.length ? (
                <>
                  {groups.map(group => (
                    <section key={group.key}>
                      <h3 className="mb-1 mt-4 flex flex-wrap items-baseline justify-between gap-x-3 px-3 text-xs font-semibold text-muted">
                        <span>{groupLabel(group.createdAt)}</span>
                        <span className="font-normal normal-case tracking-normal">
                          {group.mixed
                            ? t("history.groupCount", { count: group.entries.length })
                            : t("history.groupSummary", {
                                count: group.entries.length,
                                best: group.best === null ? "—" : formatShortSolveTime(group.best),
                              })}
                        </span>
                      </h3>
                      <ul className="m-0 list-none p-0">
                        {group.entries.map(item => (
                          <HistorySolveRow
                            key={item.id}
                            item={item}
                            name={rowNames.get(item.id)}
                            showEvent={showEvent}
                            active={activeItem?.id === item.id && (sidebarDetail || sheetOpen)}
                            checked={selectedIds.has(item.id)}
                            showCheck={selectMode}
                            opensDialog={!sidebarDetail}
                            onOpen={opener => openSolve(item, opener)}
                            onCheck={range => toggleSelected(item.id, range)}
                            onPenalty={updatePenalty}
                            onEdit={item => editor.open(item)}
                            onDelete={removeSolve}
                            marks={marks.get(item.id)}
                          />
                        ))}
                      </ul>
                    </section>
                  ))}
                  {collapsed && listed.length > PHONE_PREVIEW_COUNT ? (
                    <div className="mt-4 flex justify-center">
                      <Button variant="soft" size="sm" type="button" onClick={() => setListOpen(true)}>
                        {t("history.showAll", { count: listed.length })}
                      </Button>
                    </div>
                  ) : listed.length > visibleCount ? (
                    <div className="mt-5 flex justify-center">
                      <Button
                        variant="soft"
                        size="sm"
                        type="button"
                        onClick={() => setVisibleCount(count => count + HISTORY_PAGE_SIZE)}
                      >
                        {t("history.showMore", {
                          count: Math.min(HISTORY_PAGE_SIZE, listed.length - visibleCount),
                          remaining: listed.length - visibleCount,
                        })}
                      </Button>
                    </div>
                  ) : null}
                </>
              ) : (
                <div className="mt-5">
                  <EmptyState
                    title={t("history.emptyFiltered")}
                    action={
                      <Button
                        variant="soft"
                        size="sm"
                        type="button"
                        onClick={() => {
                          changeFilter(NO_FILTER);
                          setDayFilter(null);
                        }}
                      >
                        {t("history.clearFilters")}
                      </Button>
                    }
                  />
                </div>
              )}
            </section>

            {inlineDetail ? (
            <div className="col-span-12 lg:col-span-4">
              <div className="sticky top-24 flex flex-col gap-4">
                <section className="rounded-card bg-surface p-5 sm:p-6" aria-label={t("history.detail.title")}>
                  {detail}
                </section>
              </div>
            </div>
            ) : null}
                </div>
  );

  const historyDeskPanels: DeskPanel[] = [
    { id: "summary", label: t("history.layout.summary"), node: summaryBlock },
    { id: "phase", label: t("history.layout.phase"), node: phaseBlock },
    { id: "list", label: t("history.layout.list"), locked: true, node: listBlock },
    {
      id: "detail",
      label: t("history.detail.title"),
      node: (
        <section key="detail" className="rounded-card bg-surface p-5" aria-label={t("history.detail.title")}>
          {detail}
        </section>
      ),
    },
  ];

  // Máy tính: cột trái chỉ giữ phần tổng quan (vừa một màn, không cuộn), biểu đồ giai đoạn
  // dời sang đầu cột danh sách để cả trang chỉ còn một vùng cuộn.
  const deskSummary = layoutPrefs.isVisible("summary");
  const deskPhase = layoutPrefs.isVisible("phase");

  return (
    <div className={pageContainerClass("wide", desk ? "flex h-full flex-col" : undefined)}>
      {/* Chưa có lượt nào thì lời mời bấm giờ đứng đầu trang; ước tính Ao5 chuyển xuống dưới. */}
      <PageHeader quiet className={desk ? "mt-0 shrink-0" : "mt-6"} title={t("history.title")} description={t("history.lead")} actions={entries.length ? <Link href="/history?view=ao5" className={`${buttonClass("soft")} min-h-11`}>{t("history.ao5Estimate.title")}</Link> : undefined} />
      <FilePicker ref={fileRef} accept="application/json,.json" label={t("history.importJson")} onFile={onImport} />
      <FilePicker ref={cstimerFileRef} accept="application/json,.json,.txt,text/plain" label={t("history.importCstimer")} onFile={onImportCstimer} />
      {importError ? (
        <ErrorNote boxed as="div" className="mt-3 rounded-card">
          {importError}
          {pickAgain ? (
            <Button variant="soft" size="sm" type="button" className="mt-2 block" onClick={() => cstimerFileRef.current?.click()}>
              {t("history.pickFile")}
            </Button>
          ) : null}
        </ErrorNote>
      ) : null}
      {cstimerMessage ? (
        <div className="mt-3 rounded-card bg-success-soft px-4 py-3 text-sm text-ink">{cstimerMessage}</div>
      ) : null}
      {entries.length && deskLayout.custom ? (
        <DeskLayout className="mt-2" controls={deskLayout} panels={historyDeskPanels} />
      ) : entries.length && desk ? (
        <div className="mt-2 grid min-h-0 flex-1 grid-cols-[minmax(0,7fr)_minmax(0,5fr)] grid-rows-[minmax(0,1fr)] gap-6">
          {deskSummary ? <div className="min-h-0 overflow-y-auto pb-2 scroll-hidden">{summaryBlock}</div> : null}
          <div ref={restorePaneScroll} onScroll={rememberPaneScroll} className={cn("flex min-h-0 flex-col gap-6 overflow-y-auto pb-2 scroll-hidden", !deskSummary && "col-span-2")}>
            {deskPhase ? phaseBlock : null}
            {listBlock}
          </div>
        </div>
      ) : entries.length ? (
        <>
          <div className="mt-2 flex flex-col gap-6">
            {layoutPrefs.orderedDefs.map(def => {
              if (def.id === "summary" && layoutPrefs.isVisible("summary"))
                return summaryBlock;
              if (def.id === "phase" && layoutPrefs.isVisible("phase"))
                return phaseBlock;
              if (def.id !== "list") return null;
              return listBlock;
            })}
          </div>
        </>
      ) : (
        <div className="mt-4">
          <HistoryEmptyState
            importRef={focusTransfer}
            onImportCstimer={() => cstimerFileRef.current?.click()}
            onImportJson={() => fileRef.current?.click()}
          />
        </div>
      )}
      {!sidebarDetail ? (
        <Sheet
          open={sheetOpen && Boolean(activeItem)}
          onOpenChange={setSheetOpen}
          title={t("history.detail.title")}
          closeLabel={t("history.detail.close")}
          returnFocusRef={detailOpener}
        >
          <div className="px-2 pb-2">{detail}</div>
        </Sheet>
      ) : null}
      <SolveEditDialog editor={editor} />
      {replayDialogs}
      <ConfirmDeleteDialog
        open={Boolean(pendingRestore)}
        onOpenChange={open => !open && setPendingRestore(null)}
        title={t("history.restoreTitle")}
        description={t("history.restoreDetail", { count: pendingRestore?.missing ?? 0, total: pendingRestore?.total ?? 0 })}
        confirmLabel={t("history.restoreConfirm")}
        confirmIcon={<FileUp className="text-base" />}
        onConfirm={() => {
          if (pendingRestore) restoreBackup(pendingRestore.payload);
          setPendingRestore(null);
        }}
      />
      <BulkSessionDialog
        open={bulkSessionOpen}
        count={selectedIds.size}
        sessions={selectionSessions}
        onClose={() => setBulkSessionOpen(false)}
        onConfirm={applyBulkSession}
      />
      <BulkPenaltyDialog
        open={bulkPenaltyOpen}
        count={selectedIds.size}
        onClose={() => setBulkPenaltyOpen(false)}
        onConfirm={applyBulkPenalty}
      />
      <BulkTagDialog
        open={bulkTagOpen}
        count={selectedIds.size}
        tags={tags}
        onClose={() => setBulkTagOpen(false)}
        onConfirm={tag => {
          let result;
          try {
            result = tagSolveHistoryMany(selectedIds, tag);
          } catch (error) {
            if (!(error instanceof SolveHistoryStorageError)) throw error;
            toast.error(t("timer.historySaveFailed"));
            return;
          }
          setEntries(result.entries);
          const skipped = selectedIds.size - result.updated;
          toast(
            skipped > 0
              ? t("history.bulkTag.partial", { count: result.updated, tag, skipped })
              : t("history.bulkTag.done", { count: result.updated, tag })
          );
        }}
      />
      <ConfirmDeleteDialog
        open={bulkDeleteOpen}
        onOpenChange={setBulkDeleteOpen}
        title={t("history.bulkDeleteTitle", { count: selectedIds.size })}
        description={[t("history.bulkDeleteDetail"), hiddenSelectedNote ? `${hiddenSelectedNote}.` : ""].filter(Boolean).join(" ")}
        confirmLabel={t("history.deleteSelected")}
        onConfirm={() => {
          const removed = entries.filter(entry => selectedIds.has(entry.id));
          if (!saveHistoryChange(() => deleteSolveHistoryMany(selectedIds))) return;
          if (removed.length) {
            toastWithUndo(t, t("history.deletedToast", { count: removed.length }), () => saveHistoryChange(() => restoreSolveHistory(removed)));
          }
          setSelectedIds(new Set());
          setBulkDeleteOpen(false);
        }}
      />
    </div>
  );
}
