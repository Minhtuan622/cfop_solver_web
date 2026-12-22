import { lazy, Suspense, type ComponentProps, type ComponentType } from "react";

// Ô chứa biểu đồ đã có chiều cao cố định, nên lúc chờ tải không cần khung thay thế và trang không nhảy.
function deferred<P extends object>(load: () => Promise<ComponentType<P>>) {
  const Plot = lazy(async () => ({ default: await load() }));
  return function DeferredPlot(props: P) {
    return (
      <Suspense fallback={null}>
        <Plot {...(props as ComponentProps<typeof Plot>)} />
      </Suspense>
    );
  };
}

export const TrendPlot = deferred(async () => (await import("./HistoryPlots")).TrendPlot);
export const PhasePlot = deferred(async () => (await import("./HistoryPlots")).PhasePlot);
export const RecordPlot = deferred(async () => (await import("./HistoryPlots")).RecordPlot);
