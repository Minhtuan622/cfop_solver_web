import { useLocation } from "wouter";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { coachTimerOwner, createCoachTimerPath } from "@/lib/coachTimerLink";
import { formatNumber, localeOf } from "@/lib/locale";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { countCoachExactCasePractice, type CoachDrillPhase } from "../lib/coachDrillCycle";

export function CoachExactCaseButton({ phase, id, entries, sessions, now }: {
  phase: CoachDrillPhase; id: string; entries: readonly SolveHistoryEntry[]; sessions: readonly SolveSession[]; now: number;
}) {
  const { t, language } = useLanguage();
  const [, navigate] = useLocation();
  const owner = coachTimerOwner();
  const progress = countCoachExactCasePractice(entries, sessions, phase, id, now);
  const count = (n: number) => formatNumber(n, localeOf(language));
  return <div className="flex min-w-0 flex-col gap-1">
    <Button variant="soft" className="!min-h-[48px] !whitespace-normal !transition-none self-start" onClick={() => {
      const path = owner === coachTimerOwner() ? createCoachTimerPath(phase, id) : null;
      if (path) navigate(path);
      else toast.error(t("coach.case.exactFailed"));
    }}>{t("coach.case.exactTimer", { id })}</Button>
    <p className="m-0 text-xs text-muted">{t("coach.case.exactProgress", { valid: count(progress.valid), attempts: count(progress.attempts) })}</p>
    {progress.attempts > progress.valid ? <p className="m-0 text-xs text-muted">{t("coach.case.exactGap")}</p> : null}
  </div>;
}
