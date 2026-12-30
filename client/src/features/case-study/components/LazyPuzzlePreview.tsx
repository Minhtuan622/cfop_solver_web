import type { ComponentProps } from "react";
import type { Puzzle3DCanvas as Puzzle3DCanvasComponent } from "@/features/puzzle-3d/components/Puzzle3DCanvas";
import { LazyPuzzle3DCanvas } from "@/components/common/LazyPuzzle3DCanvas";

export type LazyPuzzlePreviewProps = Pick<
  ComponentProps<typeof Puzzle3DCanvasComponent>,
  "eventId" | "puzzle" | "scramble" | "language" | "model3d" | "toggleSideOnPhone" | "only3d"
> & {
  loadingLabel: string;
  frameClassName?: string;
};

export function LazyPuzzlePreview({
  eventId,
  puzzle,
  scramble,
  language,
  model3d,
  toggleSideOnPhone,
  only3d,
  loadingLabel,
  // Chiều cao cố định: để khung tự lấy theo canvas thì thu màn hình lại nó vẫn giữ cỡ cũ và nút góc nhìn bị cắt.
  frameClassName = "relative h-64 overflow-hidden rounded-xl bg-surface-2 max-sm:h-36",
}: LazyPuzzlePreviewProps) {
  return (
    <div className={frameClassName}>
      <LazyPuzzle3DCanvas
        fallback={
          <div className="flex h-64 max-sm:h-36 items-center justify-center text-sm text-muted">
            {loadingLabel}
          </div>
        }
        eventId={eventId}
        puzzle={puzzle}
        scramble={scramble}
        language={language}
        model3d={model3d}
        toggleSideOnPhone={toggleSideOnPhone}
        only3d={only3d}
      />
    </div>
  );
}
