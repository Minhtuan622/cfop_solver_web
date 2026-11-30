import { Calendar3, ExternalLink, GeoAlt } from "@/components/ui/Icon";
import { Button, buttonClass } from "@/components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { flagEmoji, formatDayRange } from "../lib/wcaCalendar";
import { mapsUrl, type CompetitionInfo } from "../lib/myCompetitions";
import { MyCompetitionDetailView } from "./MyCompetitionDetail";

/**
 * Chi tiết một giải trong hộp thoại rộng: tiêu đề cố định phía trên, nội dung cuộn bên trong chia thành các khối
 * (tổng quan, môn thi, lịch, vòng, kết quả, số liệu đăng ký, quy định, đội ngũ, liên kết, thí sinh).
 */
export function CompetitionDetailDialog({
  competition,
  open,
  onOpenChange,
}: {
  competition: CompetitionInfo;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { language, t } = useLanguage();
  const range = formatDayRange(competition.startDate, competition.endDate, language);
  const flag = flagEmoji(competition.countryIso2);
  const map = mapsUrl(competition);
  return (
    <Dialog open={open} onOpenChange={onOpenChange} dialogClassName="sm:max-w-6xl sm:max-h-[min(92vh,64rem)]">
      <DialogContent>
        <DialogHeader className="gap-2 px-6 pb-4 pt-6 sm:px-8">
          <DialogTitle className="text-xl sm:text-2xl">{competition.name}</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <Calendar3 className="text-xs" aria-hidden="true" />
              {range.days} {range.months} {competition.startDate.slice(0, 4)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              {flag ? <span aria-hidden="true">{flag}</span> : <GeoAlt className="text-xs" aria-hidden="true" />}
              {[competition.venue, competition.city].filter(Boolean).join(" · ")}
            </span>
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 sm:px-8">
          <MyCompetitionDetailView competitionId={competition.id} />
        </div>
        <DialogFooter className="flex-col items-stretch gap-3 px-6 pb-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          {map ? (
            <a href={map} target="_blank" rel="noopener noreferrer" className={buttonClass("soft", "md")}>
              <GeoAlt className="text-base" aria-hidden="true" />
              {t("wca.mine.openMap")}
            </a>
          ) : (
            <span />
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <a href={competition.wcaUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "md")}>
              {t("wca.mine.openOnWca")}
              <ExternalLink className="text-xs" aria-hidden="true" />
            </a>
            <Button variant="primary" size="md" type="button" onClick={() => onOpenChange(false)}>
              {t("wca.mine.close")}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
