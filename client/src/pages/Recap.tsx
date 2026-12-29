import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Share } from "@/components/ui/Icon";
import { PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { sendMascotCard } from "@/components/common/mascot/mascotCard";
import { useLanguage } from "@/contexts/LanguageContext";
import { readReviewDayKeys } from "@/features/case-study/reviewStreak";
import { buildRecap, recapYear } from "@/features/recap/lib/recap";
import { YearlyReport } from "@/features/recap/components/YearlyReport";
import { renderRecapCard } from "@/features/recap/lib/recapCard";
import { dayKey } from "@/features/timer/lib/dailyDigest";
import { CFOP_CLOUD_APPLIED_EVENT } from "@/lib/cloudSyncSignal";
import { formatShortSolveTime } from "@/lib/formatShortSolveTime";
import { mascotAnimal, mascotState } from "@/lib/mascot";
import { solvesXp, studyXp } from "@/lib/mascotXp";
import { siteUrl } from "@/lib/pageMeta";
import { readSolveHistory } from "@/lib/solveHistory";
import { readStoredSessions } from "@/lib/solveSessions";
import { timerEventLabel } from "@/lib/timerEvents";
import { readWardrobe } from "@/lib/wardrobe";

function readData() {
  const entries = readSolveHistory();
  const reviewDays = readReviewDayKeys();
  return {
    recap: buildRecap(entries, reviewDays, recapYear(new Date()), readStoredSessions()),
    mascot: mascotState([...entries.map(entry => dayKey(entry.createdAt)), ...reviewDays], solvesXp(entries) + studyXp()),
  };
}

/** Tổng kết năm thành một tấm ảnh để khoe. Ảnh dựng ngay trên máy. */
export default function Recap() {
  const { language, t } = useLanguage();
  const [data, setData] = useState(readData);
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const { recap, mascot } = data;

  // Lịch sử tải từ tài khoản về sau khi trang đã mở.
  useEffect(() => {
    const reload = () => setData(readData());
    window.addEventListener(CFOP_CLOUD_APPLIED_EVENT, reload);
    return () => window.removeEventListener(CFOP_CLOUD_APPLIED_EVENT, reload);
  }, []);

  const stats = useMemo(() => {
    const event = timerEventLabel(recap.event, language);
    const time = (value: number | null) => (value === null ? "–" : formatShortSolveTime(value));
    return [
      { label: t("recap.solves"), value: String(recap.solves) },
      { label: t("recap.days"), value: String(recap.days) },
      { label: t("recap.single", { event }), value: time(recap.single) },
      { label: t("recap.ao5", { event }), value: time(recap.ao5) },
      { label: t("recap.streak"), value: String(recap.streak) },
    ];
  }, [recap, language, t]);

  useEffect(() => {
    setImage(null);
    setFailed(false);
    if (!recap.solves) return;
    let cancelled = false;
    let url = "";
    const animal = mascotAnimal(new Date());
    renderRecapCard({
      animal,
      size: mascot.size,
      worn: readWardrobe().worn,
      title: t("recap.title", { year: recap.year }),
      level: t("recap.level", { name: t(`mascot.name.${animal}`), level: mascot.level }),
      stats,
      site: new URL(siteUrl()).host,
    }).then(
      blob => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setImage({ file: new File([blob], `cfop-${recap.year}.png`, { type: "image/png" }), url });
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [recap, mascot, stats, t]);

  const share = async () => {
    if (image && (await sendMascotCard(image.file)) === "saved") toast.success(t("mascot.card.saved"));
  };
  const title = t("recap.title", { year: recap.year });

  return (
    <div className={pageContainerClass("compact", "flex flex-col items-center gap-4 text-center")}>
      <PageHeader quiet title={title} />
      <YearlyReport />
      <div className="flex flex-col items-center gap-1">
        <h2 className="m-0 text-lg font-semibold text-ink">{t("recap.imageTitle", { year: recap.year })}</h2>
        <p className="m-0 max-w-sm text-xs text-muted">{t("recap.imageScope", { year: recap.year })}</p>
      </div>
      {!recap.solves ? (
        <>
          <p className="m-0 font-display text-3xl font-bold text-ink">{title}</p>
          <p className="m-0 max-w-sm text-sm text-muted">{t("recap.empty", { year: recap.year })}</p>
        </>
      ) : failed ? (
        <>
          <p className="m-0 text-sm text-muted" role="status">{t("recap.failed")}</p>
          <dl className="m-0 grid w-full max-w-sm grid-cols-2 gap-2 text-left">
            {stats.map(item => (
              <div key={item.label} className="flex flex-col-reverse rounded-panel bg-surface p-3">
                <dt className="text-xs text-muted">{item.label}</dt>
                <dd className="m-0 font-display text-xl font-bold tabular-nums text-ink">{item.value}</dd>
              </div>
            ))}
          </dl>
          <Button variant="soft" size="md" type="button" onClick={() => setData(readData())}>{t("recap.retry")}</Button>
        </>
      ) : (
        <>
          {image ? (
            <img src={image.url} alt={`${title}. ${stats.map(item => `${item.value} ${item.label}`).join(", ")}`} className="h-auto w-full max-w-[min(26rem,calc((100dvh-14rem)*0.8))] rounded-card max-sm:max-w-full" />
          ) : (
            <div role="status" aria-busy="true" aria-label={title} className="aspect-[4/5] w-full max-w-sm animate-pulse rounded-card bg-surface-2" />
          )}
          <p className="m-0 -mb-2 text-xs font-semibold text-muted">{t("recap.imageTitle", { year: recap.year })}</p>
          <Button variant="primary" size="md" icon={<Share aria-hidden="true" />} disabled={!image} onClick={() => void share()}>
            {t("recap.share")}
          </Button>
        </>
      )}
    </div>
  );
}
