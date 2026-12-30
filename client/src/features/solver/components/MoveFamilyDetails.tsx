import { useLanguage } from "@/contexts/LanguageContext";
import { PROFILE_FACES, type MoveFamilyProfile } from "../lib/moveFamilyProfile";
import type { F2lPhaseOrder, MultiSlotOutcome } from "../lib/solutionComparison";

export function MoveFamilyDetails({ entries }: { entries: readonly { label: string; profile: MoveFamilyProfile | null; multiSlot?: readonly MultiSlotOutcome[]; f2lOrder?: F2lPhaseOrder | null }[] }) {
  const { t } = useLanguage();
  if (entries.some(entry => !entry.profile)) return null;
  return (
    <details className="min-w-0 text-xs text-ink">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold text-ink">{t("solverMoveProfile.title")}</summary>
      {entries.map(({ label, profile, multiSlot, f2lOrder }) => profile && (
        <div key={label} className="mt-2 min-w-0">
          <p className="mb-1 font-semibold">{label}</p>
          <p className="mb-1 break-words font-mono tabular-nums">{PROFILE_FACES.map(face => `${face}: ${profile.faces[face]}`).join(" · ")}</p>
          <p className="mb-1 tabular-nums">{t("solverMoveProfile.other", { wide: profile.wide, slice: profile.slice, half: profile.halfTurns, rotations: profile.rotations })}</p>
          {f2lOrder ? <>
            <p className="mb-1 break-words">{f2lOrder.openingSlots.length > 0
              ? t("solverMoveProfile.openingSlots", { pairs: f2lOrder.openingSlots.join(", ") })
              : t("solverMoveProfile.noOpeningSlots")}</p>
            {f2lOrder.phases.map(phase => <p key={phase.target} className="mb-1 tabular-nums">{t("solverMoveProfile.f2lPhaseTurns", { target: phase.target, turns: phase.turns })}</p>)}
          </> : null}
          {multiSlot?.map(outcome => <p key={outcome.phase} className="mb-1 break-words">{t("solverMoveProfile.multiSlot", { target: outcome.phase.slice(4), pairs: outcome.gained.join(", ") })}</p>)}
        </div>
      ))}
      {entries.some(entry => entry.f2lOrder) ? <p className="mb-1 mt-2 leading-relaxed text-muted">{t("solverMoveProfile.f2lOrderLimit")}</p> : null}
      {entries.some(entry => Boolean(entry.multiSlot?.length)) ? <p className="mb-1 mt-2 leading-relaxed text-muted">{t("solverMoveProfile.multiSlotLimit")}</p> : null}
      <p className="mb-0 mt-2 leading-relaxed text-muted">{t("solverMoveProfile.limit")}</p>
    </details>
  );
}
