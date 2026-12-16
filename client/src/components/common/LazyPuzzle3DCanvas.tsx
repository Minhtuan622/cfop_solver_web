import { lazy, Suspense, useState, type ComponentProps, type ReactNode } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { Puzzle3DErrorCard } from "@/features/puzzle-3d/components/Puzzle3DErrorCard";
import type { Puzzle3DCanvas as Puzzle3DCanvasComponent } from "@/features/puzzle-3d/components/Puzzle3DCanvas";
import { isSideEvent2DPuzzle } from "@/features/puzzle-3d/lib/puzzleIds";
import { timerEventLabel } from "@/lib/timerEvents";

// Trỏ thẳng module cụ thể để Three.js/Cubing vẫn nằm trong chunk riêng (e2e/lazy-3d-loading.spec.ts).
function loadPuzzle3DCanvas() {
  return lazy(async () => ({
    default: (await import("@/features/puzzle-3d/components/Puzzle3DCanvas")).Puzzle3DCanvas,
  }));
}

// Dùng chung một lazy cho cả trang; chỉ tạo lại khi người dùng bấm Thử lại sau khi chunk hỏng tải,
// vì React.lazy giữ nguyên lần import đã lỗi.
let SharedPuzzle3DCanvas = loadPuzzle3DCanvas();

export type LazyPuzzle3DCanvasProps = ComponentProps<typeof Puzzle3DCanvasComponent> & {
  /** Nội dung hiện trong lúc chunk 3D đang tải. */
  fallback: ReactNode;
};

/**
 * Canvas 3D tải lười. Nếu chunk 3D không tải được (mất mạng, bản deploy mới xoá chunk cũ),
 * chỉ khung này đổi sang thẻ lỗi có nút Thử lại; phần còn lại của trang vẫn dùng được.
 */
export function LazyPuzzle3DCanvas({ fallback, ...props }: LazyPuzzle3DCanvasProps) {
  const [attempt, setAttempt] = useState(0);
  const Canvas = SharedPuzzle3DCanvas;
  return (
    <ErrorBoundary
      resetKeys={[attempt]}
      fallbackRender={() => (
        <Puzzle3DErrorCard
          label={timerEventLabel(props.eventId, props.language)}
          modelLabel={isSideEvent2DPuzzle(props.puzzle) ? "2D" : "3D"}
          language={props.language}
          onRetry={() => {
            if (Canvas === SharedPuzzle3DCanvas) SharedPuzzle3DCanvas = loadPuzzle3DCanvas();
            setAttempt(value => value + 1);
          }}
        />
      )}
    >
      <Suspense fallback={fallback}>
        <Canvas {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}
