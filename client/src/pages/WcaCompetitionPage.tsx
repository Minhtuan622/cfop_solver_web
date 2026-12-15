import { useMemo, useState } from "react";
import { Link, useRoute } from "wouter";
import { ArrowLeft, LayoutGrid } from "@/components/ui/Icon";
import { RoundButton } from "@/components/ui/DesignSystem";
import { LayoutSheet } from "@/components/common/LayoutSheet";
import { useLayoutPrefs, type BlockDef } from "@/lib/layoutPrefs";
import { SkeletonList, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { COMPETITION_SECTIONS, CompetitionExplorer, type CompetitionSection } from "@/features/wca/components/CompetitionExplorer";
import { CompetitionHero } from "@/features/wca/components/CompetitionHero";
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
  const [layoutOpen, setLayoutOpen] = useState(false);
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
  const mineDetail = mineQuery.data ?? null;
  const mine = useMemo(
    () => (mineDetail ? new Set([...(mineDetail.registeredEventIds ?? []), ...mineDetail.results.map(row => row.eventId)]) : null),
    [mineDetail]
  );
  const today = new Date().toISOString().slice(0, 10);
  const started = info ? info.startDate <= today : false;
  return (
    <div className={pageContainerClass("default", "flex flex-col gap-4 sm:gap-5")}>
      <div className="flex items-center justify-between gap-3">
        <Link href="/wca" className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
          <ArrowLeft aria-hidden="true" className="text-base" />
          {t("wcax.backToWca")}
        </Link>
        <RoundButton label={t("layout.open")} icon={<LayoutGrid />} aria-haspopup="dialog" onClick={() => setLayoutOpen(true)} />
      </div>
      {query.isLoading ? <SkeletonList rows={4} label={t("wcax.loading")} /> : null}
      {query.isError ? (
        <StatusFeedback tone="danger" title={t("wcax.failed")}>
          {errorMessage(query.error, t)}
        </StatusFeedback>
      ) : null}
      {info ? (
        <>
          <CompetitionHero info={info} mine={mine} />
          <div className={`grid items-start gap-4 sm:gap-5${showSidebar ? " lg:grid-cols-[minmax(0,1fr)_21rem]" : ""}`}>
            <div className={`${card} min-w-0`}>
              <CompetitionExplorer
                competitionId={info.id}
                eventIds={info.eventIds}
                personal={linked}
                initial={started ? "results" : "info"}
                sections={sections}
                info={
                  <div className="flex flex-col gap-7">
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
            <aside className="flex min-w-0 flex-col gap-4 sm:gap-5 lg:sticky lg:top-20 desk:!top-2">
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
      <LayoutSheet
        open={layoutOpen}
        onOpenChange={setLayoutOpen}
        title={t("wcax.layout.title")}
        preset={layoutPrefs.layout.preset}
        presets={[]}
        blocksLabel={t("wcax.layout.tabs")}
        blocks={sectionDefs.map(def => ({ id: def.id, label: t(`wcax.section.${def.id}`), visible: sections.includes(def.id as CompetitionSection) }))}
        extraToggles={[{ id: "sidebar", label: t("wcax.layout.sidebar"), visible: showSidebar }]}
        onPreset={layoutPrefs.setPreset}
        onToggle={(id, visible) => {
          // Luôn giữ ít nhất một tab.
          if (!visible && isSection(id) && sections.length === 1 && sections[0] === id) return;
          layoutPrefs.setVisible(id, visible);
        }}
        onReorder={order => layoutPrefs.setOrder([...order, "sidebar"])}
        onReset={layoutPrefs.reset}
        custom={layoutPrefs.custom}
        device={layoutPrefs.device}
      />
    </div>
  );
}
