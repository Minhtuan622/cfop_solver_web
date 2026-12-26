import { buttonClass } from "@/components/ui/Button";
import { reportContextHref, type ReportContext } from "@/features/info/lib/bugReport";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

/** Open a blank report in a separate tab; preserve the current solve or timer. */
export function ReportProblemLink({ context }: { context: ReportContext }) {
  const { t } = useLanguage();
  return (
    <a
      href={reportContextHref(context)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(buttonClass("outline", "sm"), "min-h-11 max-w-full !whitespace-normal text-center !leading-snug")}
    >
      {t("report.problemLink")}
    </a>
  );
}
