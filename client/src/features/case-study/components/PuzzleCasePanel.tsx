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
  loadingLabel,
  previewProps,
  ...practice
}: CasePracticeProps<Case> & {
  language: "vi" | "en";
  caseLabel: string;
  eventId: TimerEventId;
  puzzle: Preview["puzzle"];
  scrambleOf: (algorithm: string) => string;
  loadingLabel: string;
  previewProps?: (scramble: string) => Partial<Preview>;
}) {
  const { activeCase } = practice as CasePracticeProps<Case>;
  if (!activeCase) return <CasePracticeEmpty />;
  const scramble = scrambleOf(activeCase.algorithm);
  return (
    <CasePracticePanel
      {...(practice as CasePracticeProps<Case>)}
      activeCase={activeCase}
      caseLabel={caseLabel}
      caseScramble={{ eventId, scramble }}
      preview={
        <LazyPuzzlePreview
          eventId={eventId}
          puzzle={puzzle}
          scramble={scramble}
          language={language}
          loadingLabel={loadingLabel}
          {...previewProps?.(scramble)}
        />
      }
    />
  );
}
