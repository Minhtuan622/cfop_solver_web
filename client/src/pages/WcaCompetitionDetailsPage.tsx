import { Link, useRoute } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { PageHeader, SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { CompetitionDetailSections } from "@/features/wca/components/MyCompetitionDetail";

/** Trang chi tiết giải: quy định, ban tổ chức, liên kết (điện thoại tách khỏi trang tóm tắt). */
export default function WcaCompetitionDetailsPage() {
  const { t } = useLanguage();
  const [, params] = useRoute("/wca/competitions/:id/details");
  const id = params?.id ?? "";
  const trpc = useTRPC();
  const query = useQuery(trpc.wca.competitionInfo.queryOptions({ id }, { enabled: Boolean(id), staleTime: 5 * 60 * 1000, retry: false }));
  const info = query.data;
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
      <PageHeader
        title={info?.name ?? t("wcax.competition.title")}
        actions={
          <Link href={`/wca/competitions/${id}`} className={buttonClass("secondary", "md")}>
            {t("wcax.backToCompetition")}
          </Link>
        }
      />
      {query.isLoading ? <SkeletonList rows={4} label={t("wcax.loading")} /> : null}
      {query.isError ? (
        <StatusFeedback tone="danger" title={t("wcax.failed")}>
          {errorMessage(query.error, t)}
        </StatusFeedback>
      ) : null}
      {info ? (
        <div className="flex flex-col gap-5">
          <CompetitionDetailSections info={info} />
        </div>
      ) : null}
    </div>
  );
}
