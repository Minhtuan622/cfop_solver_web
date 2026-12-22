import { createContext, useContext, useState } from "react";
import { Check, Dices, Download, FileUp, MoreHorizontal } from "@/components/ui/Icon";
import { RoundButton } from "@/components/ui/DesignSystem";
import { OptionsGroup, OptionsRow, OptionsSheet } from "@/components/common/OptionsSheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { useMediaQuery } from "@/lib/useMediaQuery";

/** Nhập / xuất tiến độ của bộ đang mở; khung ôn cung cấp, menu "⋯" của case dùng. */
export const StudyBackupContext = createContext<{ onImport: () => void; onExport: () => void } | null>(null);

export function CaseOptionsMenu({
  mastered,
  onToggleMastered,
  onChooseNext,
}: {
  mastered?: boolean;
  onToggleMastered?: () => void;
  onChooseNext?: () => void;
}) {
  const { t } = useLanguage();
  const backup = useContext(StudyBackupContext);
  // Máy lớn đã có sẵn nút cho hai việc này ngay trên thẻ case.
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const [open, setOpen] = useState(false);
  const caseRows = phone && (onChooseNext || onToggleMastered);
  if (!backup && !caseRows) return null;
  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <>
      <RoundButton size="sm" label={t("study.practice.options")} icon={<MoreHorizontal />} onClick={() => setOpen(true)} />
      <OptionsSheet open={open} onOpenChange={setOpen} title={t("study.practice.options")}>
        {caseRows ? (
          <OptionsGroup title={t("study.caseLabel")}>
            {onChooseNext ? <OptionsRow icon={<Dices />} label={t("study.chooseNext")} onClick={run(onChooseNext)} /> : null}
            {onToggleMastered ? (
              <OptionsRow
                icon={<Check />}
                label={mastered ? t("study.unmarkMastered") : t("study.markMastered")}
                onClick={run(onToggleMastered)}
              />
            ) : null}
          </OptionsGroup>
        ) : null}
        {backup ? (
          <OptionsGroup title={t("study.progressData")}>
            <OptionsRow icon={<FileUp />} label={t("study.importProgress")} onClick={run(backup.onImport)} />
            <OptionsRow icon={<Download />} label={t("study.exportBackup")} onClick={run(backup.onExport)} />
          </OptionsGroup>
        ) : null}
      </OptionsSheet>
    </>
  );
}
