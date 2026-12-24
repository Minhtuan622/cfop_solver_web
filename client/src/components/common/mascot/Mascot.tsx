import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatDate, localeOf } from "@/lib/locale";
import { lunarNewYear, mascotAnimal, MASCOT_SIZE_LEVELS, type MascotAnimal, type MascotState } from "@/lib/mascot";
import { xpForLevel } from "@/lib/mascotXp";
import { cn } from "@/lib/utils";
import { MascotArt } from "./MascotArt";

/** Linh vật con giáp: chạm vào để xem cấp, chuỗi ngày và cách nuôi. Không dẫn đi trang nào. */
export function Mascot({ animal, state, className }: { animal: MascotAnimal; state: MascotState; className?: string }) {
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const name = t(`mascot.name.${animal}`);
  const status =
    state.gap === null ? "new" : state.sleeping ? "sleeping" : state.gap === 0 ? "fed" : state.gap === 1 ? "hungry" : "broken";
  const have = state.xp - xpForLevel(state.level);
  const need = xpForLevel(state.level + 1) - xpForLevel(state.level);
  const xpText = t("mascot.xp", { have, need, next: state.level + 1 });
  const thisYear = new Date().getFullYear();
  const newYear = [thisYear, thisYear + 1].map(lunarNewYear).find(day => day > new Date())!;
  return (
    <>
      <Button variant="ghost" size="plain" className={cn("p-0", className)} aria-haspopup="dialog" aria-label={t("mascot.open", { name })} onClick={() => setOpen(true)}>
        <MascotArt animal={animal} size={state.size} sleeping={state.sleeping} className="block h-auto w-full" />
      </Button>
      <Sheet open={open} onOpenChange={setOpen} title={name}>
        <div className="flex flex-col items-center gap-3 px-2 pb-2 text-center">
          <MascotArt animal={animal} size={state.size} sleeping={state.sleeping} className="h-auto w-64 max-w-full" />
          <p className="m-0 font-display text-2xl font-bold text-ink">{t("mascot.level", { level: state.level })}</p>
          <div className="w-full max-w-xs">
            <ProgressBar value={have} max={need} label={t("mascot.level", { level: state.level })} valueText={xpText} size="md" />
            <p className="m-0 mt-1 text-xs font-semibold text-muted">{xpText}</p>
          </div>
          <p className="m-0 text-sm text-ink">
            {state.nextSizeLevel === null
              ? t("mascot.sizeMax")
              : t("mascot.size", { size: state.size, next: state.size + 1, level: MASCOT_SIZE_LEVELS[state.size]! })}
          </p>
          {state.streak ? <p className="m-0 text-sm font-semibold text-ink">{t("mascot.streak", { count: state.streak })}</p> : null}
          <p className="m-0 text-sm font-semibold text-ink">{t(`mascot.status.${status}`, { name })}</p>
          <p className="m-0 text-sm leading-relaxed text-muted">{t("mascot.rules")}</p>
          <p className="m-0 text-sm leading-relaxed text-muted">
            {t("mascot.nextYear", {
              date: formatDate(newYear.getTime(), localeOf(language), { day: "numeric", month: "numeric", year: "numeric" }),
              name: t(`mascot.name.${mascotAnimal(newYear)}`),
            })}
          </p>
        </div>
      </Sheet>
    </>
  );
}
