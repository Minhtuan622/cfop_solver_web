import { useLanguage } from "@/contexts/LanguageContext";
import type { CaseStudyRecord } from "@/lib/caseStudy";
import { formatTimerReadout } from "@/lib/solveHistory";

/** Lịch sử ôn của case đang xem: đã ôn mấy lần, trung bình bao lâu, quên mấy lần. */
export function CaseStatsLine({ record }: { record?: CaseStudyRecord }) {
  const { t } = useLanguage();
  if (!record?.attempts) return null;
  return (
    <p className="m-0 mt-1 text-xs tabular-nums text-muted">
      {t("study.caseStats", { attempts: record.attempts, average: formatTimerReadout(record.averageMs) })}
      {record.lapses > 0 ? ` · ${t("study.caseLapses", { lapses: record.lapses })}` : null}
    </p>
  );
}
