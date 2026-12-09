import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { CompetitionResultsView } from "./CompetitionResultsView";
import { PsychSheetView } from "./PsychSheetView";
import { RoundsView } from "./RoundsView";
import { ScramblesView } from "./ScramblesView";
import { ScheduleView } from "./ScheduleView";

export const COMPETITION_SECTIONS = ["info", "results", "psych", "schedule", "rounds", "scrambles"] as const;
export type CompetitionSection = (typeof COMPETITION_SECTIONS)[number];
type Section = CompetitionSection;

// Results, psych sheet and schedule of one competition. With `personal` the
// schedule also shows the signed-in competitor's own groups and judging jobs.
export function CompetitionExplorer({
  competitionId,
  eventIds,
  personal = false,
  highlightWcaId: highlightOverride = null,
  initial = "results",
  info = null,
  sections = COMPETITION_SECTIONS,
}: {
  competitionId: string;
  eventIds: readonly string[];
  personal?: boolean;
  highlightWcaId?: string | null;
  initial?: Section;
  /** Nội dung tab "Thông tin"; không truyền thì tab này không hiện. */
  info?: React.ReactNode;
  /** Tab nào hiện và theo thứ tự nào (bố cục người dùng); rỗng thì hiện tất cả. */
  sections?: readonly Section[];
}) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const profile = useQuery(trpc.cfopAccount.wca.profile.queryOptions(undefined, { staleTime: 10 * 60 * 1000, retry: false }));
  const highlightWcaId = highlightOverride ?? profile.data?.wcaId ?? null;
  const available = (sections.length ? sections : COMPETITION_SECTIONS).filter(id => id !== "info" || info);
  const [picked, setPicked] = useState<Section>(initial);
  const section = available.includes(picked) ? picked : (available[0] ?? "results");
  const setSection = setPicked;
  return (
    <section>
      <div role="tablist" aria-label={t("wcax.explorer")} className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&>*]:shrink-0">
        {available.map(id => (
          <Button
            key={id}
            type="button"
            role="tab"
            aria-selected={section === id}
            variant={section === id ? "selected" : "secondary"}
            size="sm"
            onClick={() => setSection(id)}
          >
            {t(`wcax.section.${id}`)}
          </Button>
        ))}
      </div>
      {section === "info" ? info : null}
      {section === "results" ? <CompetitionResultsView competitionId={competitionId} /> : null}
      {section === "psych" ? (
        <PsychSheetView competitionId={competitionId} eventIds={eventIds} highlightWcaId={highlightWcaId} />
      ) : null}
      {section === "rounds" ? <RoundsView competitionId={competitionId} /> : null}
      {section === "scrambles" ? <ScramblesView competitionId={competitionId} /> : null}
      {section === "schedule" ? <ScheduleView competitionId={competitionId} personal={personal} /> : null}
    </section>
  );
}
