import { useState, type ReactNode } from "react";
import { ChevronUp, ListUl } from "@/components/ui/Icon";
import { PanelHeader, RoundButton, Surface } from "@/components/ui/DesignSystem";
import { useLanguage } from "@/contexts/LanguageContext";

export function SolverSolutionSidebar({ children, wide = false, actions }: { children?: ReactNode; wide?: boolean; actions?: ReactNode }) {
  const { t } = useLanguage();
  const [solutionOpen, setSolutionOpen] = useState(true);
  // Chưa có lời giải thì không chiếm chỗ bằng một thẻ trống.
  if (!children) return null;
  return (
    <aside className={wide ? "col-span-12" : "col-span-12 xl:col-span-4"}>
      <Surface
        className="p-4 lg:p-6 xl:sticky desk:!top-2"
        style={{ top: "6rem" }}
        aria-label={t("home.solutionTitle")}
      >
        <PanelHeader
          className="mb-4"
          icon={<ListUl />}
          title={t("home.solutionTitle")}
          actions={
            <>
            {actions}
            <RoundButton
              tone="plain"
              size="sm"
              label={t("home.toggleSolution")}
              aria-expanded={solutionOpen}
              onClick={() => setSolutionOpen(open => !open)}
              icon={
                <ChevronUp
                  style={{
                    transform: solutionOpen ? "none" : "rotate(180deg)",
                    transition: "transform .15s",
                  }}
                />
              }
            />
            </>
          }
        />
        {solutionOpen ? (
          <>
            {children}
          </>
        ) : null}
      </Surface>
    </aside>
  );
}
