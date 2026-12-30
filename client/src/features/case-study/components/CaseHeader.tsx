import { useContext, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Dices } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import type { CaseStudyRecord } from "@/lib/caseStudy";
import { OpenCasePickerContext } from "../casePickContext";
import { CaseOptionsMenu } from "./CaseOptionsMenu";
import { CaseStatusBadge } from "./CaseParts";
import { CaseStatsLine } from "./CaseStatsLine";
import { SHORT_SPLIT } from "./shortSplit";

/**
 * Đầu thẻ luyện của mọi bộ: hình nhỏ, tên, trạng thái và menu.
 * Điện thoại đưa trạng thái xuống dưới tên để tên dài không bị ép thành cột hẹp hay đè lên nhãn.
 */
export function CaseHeader({
  thumbnail, label, name, record, mastered, showChooseNext = true, canChooseNext, onChooseNext, onToggleMastered,
}: {
  thumbnail?: ReactNode;
  label: ReactNode;
  name: ReactNode;
  record?: CaseStudyRecord;
  mastered: boolean;
  showChooseNext?: boolean;
  canChooseNext: boolean;
  onChooseNext: () => void;
  onToggleMastered: () => void;
}) {
  const { t } = useLanguage();
  const openPicker = useContext(OpenCasePickerContext);
  return (
    <div className={`flex items-center justify-between gap-3 px-4 py-3 sm:flex-wrap [html[data-large-text]_&]:flex-wrap sm:px-6 sm:py-4 ${SHORT_SPLIT.header}`}>
      {thumbnail ? <div className="w-24 shrink-0 sm:w-32">{thumbnail}</div> : null}
      <div className="min-w-0 flex-1 [html[data-large-text]_&]:basis-32">
        <p className="mb-1 text-xs font-semibold text-muted max-sm:hidden short:hidden">{label}</p>
        <h2 className="break-words text-base font-semibold tracking-tight text-ink lg:text-xl">{name}</h2>
        <CaseStatsLine record={record} />
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <span className="sm:hidden">
            <CaseStatusBadge mastered={mastered} />
          </span>
          {openPicker ? (
            <Button type="button" variant="soft" size="sm" onClick={openPicker}>
              {t("study.pickCase")}
            </Button>
          ) : null}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="max-sm:hidden">
          <CaseStatusBadge mastered={mastered} />
        </div>
        {showChooseNext ? (
          <Button
            type="button"
            variant="secondary"
            size="plain"
            className="px-3 py-1.5 text-xs max-sm:hidden short:hidden"
            onClick={onChooseNext}
            disabled={!canChooseNext}
          >
            <Dices className="text-base" />
            {t("study.chooseNext")}
          </Button>
        ) : null}
        <CaseOptionsMenu mastered={mastered} onChooseNext={onChooseNext} onToggleMastered={onToggleMastered} />
      </div>
    </div>
  );
}
