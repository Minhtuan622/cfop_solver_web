import { MascotArt } from "@/components/common/mascot/MascotArt";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSeconds, formatShortSolveTime } from "@/lib/formatShortSolveTime";
import type { MascotAnimal, MascotSize } from "@/lib/mascot";
import type { Worn } from "@/lib/wardrobe";
import { cn } from "@/lib/utils";
import type { Pace } from "../lib/pace";

export type PaceRunner = { animal: MascotAnimal; size: MascotSize; worn: Worn };

const PHASE_BAR = { Cross: "bg-phase-cross", F2L: "bg-phase-f2l", OLL: "bg-phase-oll", PLL: "bg-phase-pll" } as const;

/** Đường đua dưới đồng hồ: linh vật tới cờ đúng lúc bằng kỷ lục. */
export function PaceTrack({ pace, runner, elapsed }: { pace: Pace; runner: PaceRunner; elapsed: number }) {
  const { t } = useLanguage();
  const progress = Math.min(1, elapsed / pace.ms);
  const over = elapsed - pace.ms;
  return (
    <div className="mt-6 w-[min(36rem,85vw)] shrink-0" data-pace={progress.toFixed(2)} aria-live="off">
      <div className="relative h-20 short:h-14" aria-hidden="true">
        <div className="absolute bottom-0 aspect-square h-full" style={{ left: `calc((100% - 5rem) * ${progress})` }}>
          <MascotArt animal={runner.animal} size={runner.size} sleeping={false} worn={runner.worn} className="h-full w-full" />
        </div>
        <span className="absolute bottom-0 right-0 text-2xl">🏁</span>
      </div>
      {pace.phases.length ? (
        <div className="mt-1 flex gap-1" aria-hidden="true">
          {pace.phases.map((item, index) => (
            <div key={item.phase} className="min-w-0" style={{ flexGrow: item.end - (pace.phases[index - 1]?.end ?? 0), flexBasis: 0 }}>
              <span className={cn("block h-2 rounded-full", PHASE_BAR[item.phase])} />
              <span className="mt-1 block whitespace-nowrap text-left text-xs font-semibold text-muted">{item.phase}</span>
            </div>
          ))}
        </div>
      ) : (
        <span aria-hidden="true" className="mt-1 block h-2 rounded-full bg-surface-3" />
      )}
      <p className={cn("m-0 mt-2 text-sm font-semibold", over > 0 ? "text-danger" : "text-muted")}>
        {over > 0 ? t("timer.pace.over", { time: formatSeconds(over) }) : t("timer.pace.record", { time: formatShortSolveTime(pace.ms) })}
      </p>
    </div>
  );
}

/** Sau khi dừng: nhanh hay chậm hơn kỷ lục lúc bắt đầu lượt. */
export function PaceResult({ pace, elapsed }: { pace: Pace; elapsed: number }) {
  const { t } = useLanguage();
  const diff = Math.floor(elapsed / 10) - Math.floor(pace.ms / 10);
  return (
    <p className={cn("m-0 text-sm font-semibold", diff < 0 ? "text-success" : "text-muted")}>
      {diff === 0 ? t("timer.pace.tie") : t(diff < 0 ? "timer.pace.faster" : "timer.pace.slower", { time: formatSeconds(Math.abs(diff) * 10) })}
    </p>
  );
}
