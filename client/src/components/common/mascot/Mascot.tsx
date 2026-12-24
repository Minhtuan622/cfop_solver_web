import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import type { MascotAnimal, MascotState } from "@/lib/mascot";
import { cn } from "@/lib/utils";
import { MascotArt } from "./MascotArt";

/** Linh vật con giáp: chạm vào để xem chuỗi ngày và cách nuôi. Không dẫn đi trang nào. */
export function Mascot({ animal, state, className }: { animal: MascotAnimal; state: MascotState; className?: string }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const name = t(`mascot.name.${animal}`);
  const status =
    state.gap === null ? "new" : state.sleeping ? "sleeping" : state.gap === 0 ? "fed" : state.gap === 1 ? "hungry" : "broken";
  return (
    <>
      <Button variant="ghost" size="plain" className={cn("p-0", className)} aria-haspopup="dialog" aria-label={t("mascot.open", { name })} onClick={() => setOpen(true)}>
        <MascotArt animal={animal} size={state.size} sleeping={state.sleeping} className="block h-auto w-full" />
      </Button>
      <Sheet open={open} onOpenChange={setOpen} title={name}>
        <div className="flex flex-col items-center gap-3 px-2 pb-2 text-center">
          <MascotArt animal={animal} size={state.size} sleeping={state.sleeping} className="h-auto w-48" />
          {state.streak ? <p className="m-0 font-display text-2xl font-bold text-ink">{t("mascot.streak", { count: state.streak })}</p> : null}
          <p className="m-0 text-sm font-semibold text-ink">{t(`mascot.status.${status}`, { name })}</p>
          {state.daysToGrow === null ? null : <p className="m-0 text-sm text-ink">{t("mascot.grow", { count: state.daysToGrow })}</p>}
          <p className="m-0 text-sm leading-relaxed text-muted">{t("mascot.rules")}</p>
          {animal === "horse" ? <p className="m-0 text-sm leading-relaxed text-muted">{t("mascot.nextYear")}</p> : null}
        </div>
      </Sheet>
    </>
  );
}
