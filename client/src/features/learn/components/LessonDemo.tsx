import { SpeedButton } from "@/components/common/PlaybackButtons";
import { useState, useRef } from "react";
import { CubeAlgorithmReplay } from "@/components/common/CubeAlgorithmReplay";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { invertAlgorithm } from "@/lib/fastCube";
import { scrollBehavior } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type DemoItem = { key: string; label: string; alg: string; note?: string };

/** Tốc độ quay của khối minh hoạ; "slow" cho người mới nhìn kịp từng nước. */
const DEMO_PUZZLES = {
  "333": { eventId: "333", puzzle: "3x3x3" },
  "222": { eventId: "222", puzzle: "2x2x2" },
  "444": { eventId: "444", puzzle: "4x4x4" },
  "555": { eventId: "555", puzzle: "5x5x5" },
  "666": { eventId: "666", puzzle: "6x6x6" },
  "777": { eventId: "777", puzzle: "7x7x7" },
  pyram: { eventId: "pyram", puzzle: "pyraminx" },
  skewb: { eventId: "skewb", puzzle: "skewb" },
  minx: { eventId: "minx", puzzle: "megaminx" },
  fto: { eventId: "fto", puzzle: "fto" },
} as const;

/** Đảo một công thức: ký hiệu Megaminx dùng ++ và -- nên cần cách đảo riêng. */
export function invertDemoAlgorithm(puzzle: keyof typeof DEMO_PUZZLES, alg: string): string {
  if (puzzle === "minx")
    return alg
      .split(/\s+/)
      .filter(Boolean)
      .reverse()
      .map(move => (move.endsWith("++") ? `${move.slice(0, -2)}--` : move.endsWith("--") ? `${move.slice(0, -2)}++` : move.endsWith("'") ? move.slice(0, -1) : `${move}'`))
      .join(" ");
  return invertAlgorithm(alg);
}

/**
 * Khối 3D cho một bài: chọn một công thức hoặc một nước, khối dựng lại tình huống rồi quay.
 * Khối bắt đầu ở tình huống trước công thức (đảo ngược công thức từ khối đã giải).
 */
export function LessonDemo({
  items,
  puzzle = "333",
  whiteUp = false,
}: {
  items: readonly DemoItem[];
  puzzle?: keyof typeof DEMO_PUZZLES;
  /** Bài ký hiệu: cầm như lúc scramble, trắng ở trên. Các bài giải để cross trắng ở dưới. */
  whiteUp?: boolean;
}) {
  const { language, t } = useLanguage();
  const [selected, setSelected] = useState(0);
  const [token, setToken] = useState(1);
  const [speed, setSpeed] = useState(1);
  const cubeRef = useRef<HTMLDivElement>(null);
  const item = items[selected] ?? items[0];
  if (!item) return null;
  const choose = (index: number) => {
    setSelected(index);
    setToken(value => value + 1);
    // Máy nhỏ: hàng nước đi nằm dưới khối, cuộn lại cho thấy khối đang xoay.
    cubeRef.current?.scrollIntoView?.({ block: "nearest", behavior: scrollBehavior() });
  };
  return (
    <div className="flex flex-col gap-3">
      {/^\d+$/.test(puzzle) ? <p className="m-0 text-xs text-muted">{t(whiteUp ? "learn.demo.holdWhiteUp" : "learn.demo.holdWhiteDown")}</p> : null}
      <div ref={cubeRef} className="h-64 w-full overflow-hidden rounded-card bg-surface-2 sm:h-72 short:!h-48">
        <CubeAlgorithmReplay
          eventId={DEMO_PUZZLES[puzzle].eventId}
          puzzle={DEMO_PUZZLES[puzzle].puzzle}
          scramble={invertDemoAlgorithm(puzzle, item.alg)}
          algorithm={item.alg}
          language={language}
          replayToken={token}
          nativeColors={whiteUp}
          tempoScale={speed}
        />
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("learn.demo.label")}>
        {items.map((entry, index) => (
          <button
            key={entry.key}
            type="button"
            aria-pressed={index === selected}
            onClick={() => choose(index)}
            className={cn(
              "min-h-9 coarse:min-h-11 rounded-full px-3 text-sm font-semibold transition focus-visible:ring-4 focus-visible:ring-primary/20",
              index === selected ? "bg-ink text-canvas" : "bg-surface-2 text-ink hover:bg-surface-3"
            )}
          >
            {entry.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="m-0 break-words font-mono text-sm font-semibold text-ink">{item.alg}</p>
          {item.note ? <p className="m-0 mt-1 text-sm text-muted">{item.note}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SpeedButton
            label={t("learn.demo.speed")}
            value={speed}
            onChange={value => {
              setSpeed(value);
              setToken(current => current + 1);
            }}
          />
          <Button type="button" variant="secondary" size="sm" onClick={() => setToken(value => value + 1)}>
            {t("learn.demo.replay")}
          </Button>
        </div>
      </div>
    </div>
  );
}
