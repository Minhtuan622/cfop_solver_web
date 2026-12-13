import { lazy, Suspense, useState, type ComponentProps } from "react";
import type { LayoutSheetPanel as LayoutSheetPanelComponent } from "./LayoutSheetPanel";

export type { LayoutBlockItem } from "./LayoutSheetPanel";

// Phần kéo-thả (dnd-kit, ~16 KB gzip) chỉ tải khi người dùng mở bảng bố cục lần đầu,
// để các trang dùng nút "Bố cục" không phải tải nó ngay từ đầu.
const LayoutSheetPanel = lazy(() =>
  import("./LayoutSheetPanel").then(module => ({ default: module.LayoutSheetPanel }))
);

type LayoutSheetProps = ComponentProps<typeof LayoutSheetPanelComponent>;

/** Bảng chỉnh bố cục trang. Sau lần mở đầu thì giữ trong cây để hiệu ứng đóng vẫn chạy. */
export function LayoutSheet(props: LayoutSheetProps) {
  const [mounted, setMounted] = useState(props.open);
  if (props.open && !mounted) setMounted(true);
  if (!mounted) return null;
  return (
    <Suspense fallback={null}>
      <LayoutSheetPanel {...props} />
    </Suspense>
  );
}
