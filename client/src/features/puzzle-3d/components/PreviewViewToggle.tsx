import { PillBar, PillGroup } from "@/components/ui/DesignSystem";
import { cn } from "@/lib/utils";
import { BoxIcon, Grid } from "@/components/ui/Icon";
import type { PreviewView } from "../lib/previewView";

export function PreviewViewToggle({
  value,
  onChange,
  language,
  sideOnPhone = false,
  className,
}: {
  /** Điện thoại: nút xếp dọc bên phải khung xem trước thay vì nằm dưới. */
  sideOnPhone?: boolean;
  className?: string;
  value: PreviewView;
  onChange: (view: PreviewView) => void;
  language: "vi" | "en";
}) {
  return (
    <PillBar variant="soft" className={cn("mt-2 self-center bg-surface", sideOnPhone && "max-md:mt-0 max-md:flex-col max-md:rounded-3xl", className)}>
      <PillGroup<PreviewView>
        size="sm"
        label={language === "vi" ? "Kiểu hiển thị" : "Display mode"}
        value={value}
        onChange={onChange}
        className={sideOnPhone ? "max-md:flex-col" : undefined}
        options={[
          { value: "3d", label: "3D", icon: <BoxIcon aria-hidden="true" /> },
          { value: "2d", label: "2D", icon: <Grid aria-hidden="true" /> },
        ]}
      />
    </PillBar>
  );
}
