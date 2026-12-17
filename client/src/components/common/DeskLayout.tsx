import { Fragment, lazy, Suspense, type ReactNode } from "react";
import type { DeskLayoutControls } from "@/lib/deskLayout";
import { cn } from "@/lib/utils";

/** Một khối của trang trên máy tính: nội dung thật và tên hiện trong chế độ sửa. */
export type DeskPanel = { id: string; label: string; node: ReactNode; locked?: boolean };

// Phần kéo-thả (dnd-kit) chỉ tải khi người dùng bấm "Sửa bố cục trên trang".
const DeskLayoutEditor = lazy(() => import("./DeskLayoutEditor").then(module => ({ default: module.DeskLayoutEditor })));

export function deskTemplate(spans: readonly number[]) {
  return spans.map(span => `minmax(0,${span}fr)`).join(" ");
}

/**
 * Bố cục tự do trên máy tính: các cột rộng theo tỉ lệ người dùng chọn, mỗi cột cuộn riêng
 * để cả trang vừa một màn hình. Ở chế độ sửa thì thay bằng trình sửa kéo-thả.
 */
export function DeskLayout({
  controls,
  panels,
  className,
}: {
  controls: DeskLayoutControls;
  panels: readonly DeskPanel[];
  className?: string;
}) {
  if (controls.editing)
    return (
      <Suspense fallback={null}>
        <DeskLayoutEditor controls={controls} panels={panels} className={className} />
      </Suspense>
    );
  const byId = new Map(panels.map(panel => [panel.id, panel]));
  return (
    <div
      data-desk-layout
      className={cn("grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-6", className)}
      style={{ gridTemplateColumns: deskTemplate(controls.layout.columns.map(column => column.span)) }}
    >
      {controls.layout.columns.map((column, index) => (
        <div key={index} data-desk-column={index} className="flex min-h-0 min-w-0 flex-col gap-6 overflow-y-auto pb-2 scroll-hidden">
          {column.ids.map(id => (
            <Fragment key={id}>{byId.get(id)?.node ?? null}</Fragment>
          ))}
        </div>
      ))}
    </div>
  );
}
