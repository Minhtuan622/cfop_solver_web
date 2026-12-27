import { useLanguage } from "@/contexts/LanguageContext";
import { PROFILE_FACES, type MoveFamilyProfile } from "../lib/moveFamilyProfile";

export function MoveFamilyDetails({ entries }: { entries: readonly { label: string; profile: MoveFamilyProfile | null }[] }) {
  const { t } = useLanguage();
  if (entries.some(entry => !entry.profile)) return null;
  return (
    <details className="min-w-0 text-xs text-ink">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold text-ink">{t("solverMoveProfile.title")}</summary>
      {entries.map(({ label, profile }) => profile && (
        <div key={label} className="mt-2 min-w-0">
          <p className="mb-1 font-semibold">{label}</p>
          <p className="mb-1 break-words font-mono tabular-nums">{PROFILE_FACES.map(face => `${face}: ${profile.faces[face]}`).join(" · ")}</p>
          <p className="mb-1 tabular-nums">{t("solverMoveProfile.other", { wide: profile.wide, slice: profile.slice, half: profile.halfTurns, rotations: profile.rotations })}</p>
        </div>
      ))}
      <p className="mb-0 mt-2 leading-relaxed text-muted">{t("solverMoveProfile.limit")}</p>
    </details>
  );
}
