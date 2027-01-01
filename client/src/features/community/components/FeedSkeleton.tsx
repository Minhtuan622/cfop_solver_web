import { OfflineNotice } from "@/components/ui/StudioFeedback";
import { useLanguage } from "@/contexts/LanguageContext";
import { useOffline } from "@/lib/online";

/** Khung chờ hình thẻ bài trong lúc bảng tin đang tải, để trang không trống với một dòng chữ. */
export function FeedSkeleton({ count = 3 }: { count?: number }) {
  const { t } = useLanguage();
  if (useOffline()) return <OfflineNotice />;
  return (
    <div role="status" aria-label={t("community.loading")} className="flex w-full flex-col gap-3 sm:gap-4">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} aria-hidden="true" className="flex gap-3 rounded-card bg-surface px-4 py-4 motion-safe:animate-pulse sm:px-5">
          <span className="size-10 shrink-0 rounded-full bg-surface-3" />
          <div className="min-w-0 flex-1 space-y-2.5 pt-1">
            <span className="block h-3 w-1/3 rounded-full bg-surface-3" />
            <span className="block h-16 rounded-xl bg-surface-2" />
            <span className="block h-3 w-1/4 rounded-full bg-surface-3" />
          </div>
        </div>
      ))}
      <span className="sr-only">{t("community.loading")}</span>
    </div>
  );
}
