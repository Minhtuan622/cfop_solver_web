import { useState } from "react";
import { OptionsChoices } from "@/components/common/OptionsSheet";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { useLanguage } from "@/contexts/LanguageContext";
import { PRACTICE_KINDS, type PracticeDraw, type PracticeSelection } from "../lib/practiceScrambles";

/** Chọn loại case để luyện (OLL, PLL, ZBLL…) và hiện case đang ra. Công thức ẩn cho tới khi bạn bấm xem. */
export function PracticeBar({
  selection,
  draw,
  loading,
  onSelect,
  list = false,
}: {
  /** Hiện thành ô chạm một lần (bảng Tùy chọn trên điện thoại). */
  list?: boolean;
  selection: PracticeSelection;
  draw: PracticeDraw | null;
  loading: boolean;
  onSelect: (selection: PracticeSelection) => void;
}) {
  const { t } = useLanguage();
  const [revealed, setRevealed] = useState<string | null>(null);
  const showAlg = draw !== null && revealed === draw.caseId + draw.scramble;
  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {list ? (
          <div className="w-full">
            <OptionsChoices<PracticeSelection>
              title={t("timer.practice.label")}
              columns={2}
              value={selection}
              options={[
                { value: "standard" as const, label: t("timer.practice.standardShort") },
                ...PRACTICE_KINDS.map(kind => ({ value: kind, label: t(`timer.practice.kind.${kind}`) })),
              ]}
              onChange={onSelect}
            />
          </div>
        ) : (
        <label className="w-full sm:w-80">
          <span className="sr-only">{t("timer.practice.label")}</span>
          <Select className="rounded-full px-3.5 py-2.5" value={selection} onChange={event => onSelect(event.target.value as PracticeSelection)}>
            <option value="standard">{t("timer.practice.standard")}</option>
            {PRACTICE_KINDS.map(kind => (
              <option key={kind} value={kind}>
                {t(`timer.practice.kind.${kind}`)}
              </option>
            ))}
          </Select>
        </label>
        )}
        {draw && selection !== "standard" ? (
          <>
            <span className="rounded-full bg-primary-soft px-3 py-1.5 text-sm font-semibold text-ink" data-testid="practice-case">
              {draw.caseName}
            </span>
            <Button variant="secondary" size="sm" type="button" disabled={loading} onClick={() => setRevealed(showAlg ? null : draw.caseId + draw.scramble)}>
              {showAlg ? t("timer.practice.hideAlg") : t("timer.practice.showAlg")}
            </Button>
          </>
        ) : null}
      </div>
      {showAlg && draw ? <p className="m-0 break-words font-mono text-sm text-muted">{draw.algorithm}</p> : null}
      {selection !== "standard" ? <p className="m-0 text-xs text-muted">{t("timer.practice.note")}</p> : null}
    </div>
  );
}
