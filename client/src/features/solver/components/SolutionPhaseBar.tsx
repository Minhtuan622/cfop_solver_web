import { useLanguage } from "@/contexts/LanguageContext";
import { simplePhase } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

export type PhaseSegment = { name: string; start: number; end: number };

type PhaseTone = "cross" | "f2l" | "oll" | "pll";

/** Giai đoạn chưa tới: nền trung tính, giữ chữ rõ; dải màu dưới đáy vẫn cho biết nhóm. */
const STRIPE_CLASS: Record<PhaseTone, string> = {
  cross: "bg-phase-cross",
  f2l: "bg-phase-f2l",
  oll: "bg-phase-oll",
  pll: "bg-phase-pll",
};

const TONE_CLASS: Record<PhaseTone, string> = {
  cross: "bg-phase-cross text-on-phase",
  f2l: "bg-phase-f2l text-on-phase",
  oll: "bg-phase-oll text-on-phase-oll",
  pll: "bg-phase-pll text-on-phase",
};

/** Gom tên giai đoạn của bộ giải về 4 nhóm CFOP để tô màu. */
export function phaseTone(name: string): PhaseTone {
  if (name.startsWith("pll")) return "pll";
  if (name.startsWith("oll") || name === "zbll" || name === "1lll") return "oll";
  if (name.startsWith("f2l") || /^x{2,4}cross_/.test(name)) return "f2l";
  return "cross";
}

/**
 * Thanh giai đoạn của lời giải: độ rộng tỉ lệ với số nước, vạch trắng là vị trí đang xem,
 * bấm vào một giai đoạn để nhảy tới đầu giai đoạn đó.
 */
export function SolutionPhaseBar({
  phases,
  cursor,
  onSeek,
  className,
}: {
  phases: readonly PhaseSegment[];
  cursor: number;
  onSeek: (cursor: number) => void;
  className?: string;
}) {
  const { language, t } = useLanguage();
  const visible = phases.filter(phase => phase.end > phase.start);
  const total = visible.reduce((sum, phase) => sum + (phase.end - phase.start), 0);
  if (visible.length < 2 || total === 0) return null;
  return (
    <div className={cn("mt-4", className)}>
      <ol aria-label={t("home.phaseBar")} className="m-0 flex list-none gap-1 overflow-x-auto p-0 scroll-fade-x-narrow">
        {visible.map(phase => {
          const length = phase.end - phase.start;
          const active = cursor > phase.start && cursor <= phase.end;
          const progress = active ? (cursor - phase.start) / length : cursor > phase.end ? 1 : 0;
          return (
            <li key={`${phase.name}-${phase.start}`} style={{ flexGrow: Math.max(length, 3), flexBasis: 0, minWidth: "3.25rem" }}>
              <button
                type="button"
                aria-current={active ? "step" : undefined}
                onClick={() => onSeek(phase.start)}
                className={cn(
                  "relative block min-h-10 w-full overflow-hidden rounded-field px-1.5 py-1 text-left text-xs font-semibold coarse:min-h-11",
                  progress === 0 ? "bg-surface-2 text-ink" : TONE_CLASS[phaseTone(phase.name)]
                )}
              >
                {progress === 0 ? (
                  <span aria-hidden="true" className={cn("absolute inset-x-0 bottom-0 h-1", STRIPE_CLASS[phaseTone(phase.name)])} />
                ) : null}
                <span className="block truncate">{simplePhase(phase.name, language)}</span>
                <span className="block truncate font-normal">
                  {t("home.phaseMoves", { count: length })}
                </span>
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 w-0.5 bg-surface"
                    style={{ left: `${progress * 100}%` }}
                  />
                ) : null}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
