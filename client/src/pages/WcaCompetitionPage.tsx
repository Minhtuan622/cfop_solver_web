import { wcaDiscussionHref } from "@shared/wcaDiscussion";
import { buttonClass } from "@/components/ui/Button";
import { isNativeApp, publicOrigin } from "@/lib/nativeApp";
import { LayoutGrid } from "@/components/ui/Icon";
import { WcaLoadError } from "@/features/wca/components/WcaLoadError";
import { useMemo } from "react";
import { useRoute } from "wouter";
import { PageOptions, type PageLayoutOptions } from "@/components/common/PageOptions";
import { useLayoutPrefs, type BlockDef } from "@/lib/layoutPrefs";
import { SkeletonList, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { COMPETITION_SECTIONS, CompetitionExplorer, type CompetitionSection } from "@/features/wca/components/CompetitionExplorer";
import { CompetitionFacts, CompetitionHero, isCompactHero } from "@/features/wca/components/CompetitionHero";
import { Counts, Links, Policies, Results, Team } from "@/features/wca/components/MyCompetitionDetail";

const card = "rounded-[2rem] bg-surface p-5 sm:p-7";
const ALL_PRESETS = ["focus", "balanced", "analysis"] as const;
const COMPETITION_LAYOUT_BLOCKS: readonly BlockDef[] = [
  ...COMPETITION_SECTIONS.map(id => ({ id, presets: ALL_PRESETS })),
  { id: "sidebar", presets: ALL_PRESETS },
];
const isSection = (id: string): id is CompetitionSection => (COMPETITION_SECTIONS as readonly string[]).includes(id);

/** Trang chi tiết một giải WCA: đầu trang, tab Thông tin / Kết quả / Lịch…, và cột phụ (ban tổ chức, liên kết). */
export default function WcaCompetitionPage() {
  const { t } = useLanguage();
  const [, params] = useRoute("/wca/competitions/:id");
  const id = params?.id ?? "";
  const trpc = useTRPC();
  const layoutPrefs = useLayoutPrefs("wca-competition", COMPETITION_LAYOUT_BLOCKS);
  const sectionDefs = layoutPrefs.orderedDefs.filter(def => isSection(def.id));
  const chosenSections = sectionDefs.filter(def => layoutPrefs.isVisible(def.id)).map(def => def.id as CompetitionSection);
  const sections = chosenSections.length ? chosenSections : sectionDefs.map(def => def.id as CompetitionSection);
  const showSidebar = layoutPrefs.isVisible("sidebar");
  const query = useQuery(trpc.wca.competitionInfo.queryOptions({ id }, { enabled: Boolean(id), staleTime: 5 * 60 * 1000, retry: false }));
  const profile = useQuery(trpc.cfopAccount.wca.profile.queryOptions(undefined, { staleTime: 10 * 60 * 1000, retry: false }));
  const linked = Boolean(profile.data?.wcaId);
  const mineQuery = useQuery(
    trpc.cfopAccount.wca.competitionDetail.queryOptions({ id }, { enabled: Boolean(id) && linked, staleTime: 5 * 60 * 1000, retry: false })
  );
  const info = query.data;
  const discussion = info && !query.isError ? wcaDiscussionHref(info.id) : undefined;
  const mineDetail = mineQuery.data ?? null;
  const mine = useMemo(
    () => (mineDetail ? new Set([...(mineDetail.registeredEventIds ?? []), ...mineDetail.results.map(row => row.eventId)]) : null),
    [mineDetail]
  );
  const today = new Date().toISOString().slice(0, 10);
  const started = info ? info.startDate <= today : false;
  // Đang thi thì kết quả chính thức chưa có: mở lịch để biết giờ này đang thi gì.
  const running = info ? started && info.endDate >= today : false;
  const competitionLayout: PageLayoutOptions = {
    title: t("wcax.layout.title"),
    preset: layoutPrefs.layout.preset,
    presets: [],
    blocksLabel: t("wcax.layout.tabs"),
    blocks: sectionDefs.map(def => ({ id: def.id, label: t(`wcax.section.${def.id}`), visible: sections.includes(def.id as CompetitionSection) })),
    extraToggles: [{ id: "sidebar", label: t("wcax.layout.sidebar"), visible: showSidebar }],
    onPreset: layoutPrefs.setPreset,
    onToggle: (id, visible) => {
      // Luôn giữ ít nhất một tab.
      if (!visible && isSection(id) && sections.length === 1 && sections[0] === id) return;
      layoutPrefs.setVisible(id, visible);
    },
    onReorder: order => layoutPrefs.setOrder([...order, "sidebar"]),
    onReset: layoutPrefs.reset,
    custom: layoutPrefs.custom,
    device: layoutPrefs.device,
  };
  return (
    <div className={pageContainerClass("default", "flex flex-col gap-4 sm:gap-5")}>
      <div className="flex items-center justify-end gap-3">
        <PageOptions label={t("wcax.layout.title")} icon={<LayoutGrid aria-hidden="true" />} layout={competitionLayout} />
      </div>
      {/* Đang tải hay lỗi thì chưa có tên giải: vẫn có tiêu đề để biết đang ở trang nào. */}
      {info ? null : <h1 className="sr-only">{t("wcax.competition.title")}</h1>}
      {query.isLoading ? <SkeletonList rows={4} label={t("wcax.loading")} /> : null}
      {query.isError ? (
        <>
          <h1 className="sr-only">{t("nav.wca")}</h1>
          <WcaLoadError error={query.error} onRetry={() => void query.refetch()} />
        </>
      ) : null}
      {info ? (
        <>
          <CompetitionHero info={info} mine={mine} />
          {discussion ? <a className={buttonClass("outline", "md")} href={isNativeApp() ? new URL(discussion, publicOrigin()).href : discussion} target={isNativeApp() ? "_blank" : undefined} rel="noopener noreferrer">
            {t("feed.wcaDiscussion.link")}
          </a> : null}
          <div className={`grid items-start gap-4 sm:gap-5${showSidebar ? " lg:grid-cols-[minmax(0,1fr)_21rem]" : ""}`}>
            <div className={`${card} min-w-0`}>
              <CompetitionExplorer
                key={info.id}
                competitionId={info.id}
                eventIds={info.eventIds}
                personal={linked}
                initial={running ? "schedule" : started ? "results" : "info"}
                sections={sections}
                forecast={info.endDate >= today}
                info={
                  <div className="flex flex-col gap-7">
                    {isCompactHero(info) ? <CompetitionFacts info={info} mine={mine} /> : null}
                    {mineDetail && mineDetail.results.length > 0 ? (
                      <div>
                        <Results detail={mineDetail} />
                      </div>
                    ) : null}
                    <Policies info={info} compact />
                  </div>
                }
              />
            </div>
            {showSidebar ? (
            <aside className="flex min-w-0 flex-col gap-4 sm:gap-5 lg:sticky lg:top-24 sticky-column desk:!top-2">
              {mineDetail ? (
                <div className={`${card} empty:hidden`}>
                  <Counts detail={mineDetail} />
                </div>
              ) : null}
              <div className={`${card} flex flex-col gap-6`}>
                <Team info={info} />
                <Links info={info} />
              </div>
            </aside>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}
