import type { TimerEventId } from "@/lib/timerEvents";
import { useState, type ComponentProps, type ReactNode } from "react";
import { CaseDiagramImage, type DiagramLane } from "@/features/last-layer/components/CaseDiagramImage";
import { PreviewViewToggle } from "@/features/puzzle-3d/components/PreviewViewToggle";
import type { PreviewView } from "@/features/puzzle-3d/lib/previewView";
import { STACKED_STUDY_QUERY, useMediaQuery } from "@/lib/useMediaQuery";
import { CasePracticeEmpty, CasePracticePanel, type CasePracticeProps } from "./CasePracticePanel";
import { LazyPuzzlePreview } from "./LazyPuzzlePreview";

type Preview = ComponentProps<typeof LazyPuzzlePreview>;

/** Khung luyện một case của các puzzle xem bằng mô hình: chỉ khác nhau ở puzzle và cách tạo scramble. */
export function PuzzleCasePanel<Case extends { id: string; name: string; algorithm: string; state?: string }>({
  diagramLane,
  smallPicture,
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
  /** Thư mục hình vẽ sẵn; bỏ trống khi case tự có sticker trong `state`. */
  diagramLane?: DiagramLane;
  /** Hình nhỏ riêng, cho bộ không có hình vẽ sẵn lẫn sticker (Roux). */
  smallPicture?: (activeCase: Case) => ReactNode;
}) {
  const stacked = useMediaQuery(STACKED_STUDY_QUERY);
  // Một cột thì mở đầu bằng hình nhỏ cạnh tên, giống thẻ luyện 3×3; bấm 3D để xem khối.
  const [phoneView, setPhoneView] = useState<PreviewView>("2d");
  const { activeCase } = practice as CasePracticeProps<Case>;
  if (!activeCase) return <CasePracticeEmpty />;
  const scramble = scrambleOf(activeCase.algorithm);
  const played = playerNotation?.(scramble) ?? scramble;
  const extra = previewProps?.(played);
  // Case không dựng được mô hình 3D thì không mời bấm 3D: bấm vào cũng chỉ thấy hình phẳng.
  const has3d = extra?.model3d !== false;
  const small = stacked && (phoneView === "2d" || !has3d);
  const toggle = <PreviewViewToggle className="mt-0" value={phoneView} onChange={setPhoneView} language={language} />;
  const model = (
    <LazyPuzzlePreview
      eventId={eventId}
      puzzle={puzzle}
      scramble={played}
      language={language}
      loadingLabel={loadingLabel}
      only3d={stacked}
      toggleSideOnPhone={!stacked}
      {...extra}
    />
  );

  return (
    <CasePracticePanel
      {...(practice as CasePracticeProps<Case>)}
      activeCase={activeCase}
      caseLabel={caseLabel}
      caseScramble={{ eventId, scramble, timerScramble: playerNotation ? played : undefined }}
      thumbnail={
        small ? smallPicture?.(activeCase) ?? <CaseDiagramImage lane={diagramLane} state={activeCase.state ?? ""} caseId={activeCase.id} label={activeCase.name} /> : undefined
      }
      previewFooter={small && has3d ? toggle : undefined}
      preview={
        small ? null : stacked ? (
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">{model}</div>
            <PreviewViewToggle value={phoneView} onChange={setPhoneView} language={language} sideOnPhone />
          </div>
        ) : (
          model
        )
      }
    />
  );
}
