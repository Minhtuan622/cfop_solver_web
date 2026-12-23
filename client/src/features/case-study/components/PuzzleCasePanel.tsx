import type { TimerEventId } from "@/lib/timerEvents";
import type { ComponentProps } from "react";
import { CasePracticeEmpty, CasePracticePanel, type CasePracticeProps } from "./CasePracticePanel";
import { LazyPuzzlePreview } from "./LazyPuzzlePreview";

type Preview = ComponentProps<typeof LazyPuzzlePreview>;

/** Khung luyện một case của các puzzle xem bằng mô hình: chỉ khác nhau ở puzzle và cách tạo scramble. */
export function PuzzleCasePanel<Case extends { name: string; algorithm: string }>({
  language,
  caseLabel,
  eventId,
  puzzle,
  scrambleOf,
  playerNotation,
  loadingLabel,
  previewProps,
  ...practice
}: CasePracticeProps<Case> & {
  language: "vi" | "en";
  caseLabel: string;
  eventId: TimerEventId;
  puzzle: Preview["puzzle"];
  scrambleOf: (algorithm: string) => string;
  /** Khi công thức viết bằng ký hiệu mà mô hình và đồng hồ không đọc được. */
  playerNotation?: (scramble: string) => string;
  loadingLabel: string;
  previewProps?: (scramble: string) => Partial<Preview>;
}) {
  const { activeCase } = practice as CasePracticeProps<Case>;
  if (!activeCase) return <CasePracticeEmpty />;
  const scramble = scrambleOf(activeCase.algorithm);
  const played = playerNotation?.(scramble) ?? scramble;
  return (
    <CasePracticePanel
      {...(practice as CasePracticeProps<Case>)}
      activeCase={activeCase}
      caseLabel={caseLabel}
      caseScramble={{ eventId, scramble, timerScramble: playerNotation ? played : undefined }}
      preview={
        <LazyPuzzlePreview
          eventId={eventId}
          puzzle={puzzle}
          scramble={played}
          language={language}
          loadingLabel={loadingLabel}
          toggleSideOnPhone
          {...previewProps?.(played)}
        />
      }
    />
  );
}
