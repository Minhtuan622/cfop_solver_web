import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Trophy } from "@/components/ui/Icon";
import { EmptyState, StatusFeedback } from "@/components/ui/StudioUI";
import { OfflineNotice } from "@/components/ui/StudioFeedback";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { siteUrl } from "@/lib/pageMeta";
import { useTRPC } from "@/lib/trpc";
import { awardName, awardValueLabel } from "../lib/awardFormat";
import type { Certificate } from "../lib/certificate";
import { AwardPerson } from "./AwardPerson";
import { CertificateDialog } from "./CertificateDialog";

/** Người và đề cử nhận giải của các mùa đã kết thúc. Người thắng lấy ảnh chứng nhận của mình, đề cử thắng thì ai cũng lấy được ảnh vinh danh. */
export function HallOfFame() {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const hall = useQuery(trpc.awards.hall.queryOptions(undefined, { staleTime: 5 * 60_000 }));
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { retry: false, staleTime: 30_000 }));
  const [certificate, setCertificate] = useState<{ card: Certificate; fileName: string } | null>(null);

  if (hall.isError) return <StatusFeedback tone="danger" onRetry={() => void hall.refetch()}>{errorMessage(hall.error, t)}</StatusFeedback>;
  if (hall.isPending) return hall.isPaused ? <OfflineNotice /> : <EmptyState flat title={t("community.loading")} />;
  if (hall.data.length === 0) return <EmptyState icon={<Trophy />} title={t("awards.hall.empty")} description={t("awards.hall.emptyDetail")} />;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {hall.data.map(season => (
        <section key={season.year} aria-labelledby={`hall-${season.year}`} className="rounded-card bg-surface p-5">
          <h2 id={`hall-${season.year}`} className="m-0 mb-3 text-base font-semibold tracking-tight text-ink">
            {t("awards.hall.year", { year: season.year })}
          </h2>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {season.winners.map(winner => {
              const award = awardName(winner.category, t, language);
              const value = awardValueLabel(winner.category, winner.value, t);
              const detail = `${award} · ${value}`;
              const person = winner.accountId !== null && winner.displayName !== null
                ? { accountId: winner.accountId, displayName: winner.displayName, avatarUrl: winner.avatarUrl }
                : null;
              // Chứng nhận của người chơi chỉ hiện cho chính họ.
              const mine = person !== null && person.accountId === account.data?.id;
              const button = person && !mine ? null : (
                <Button
                  type="button"
                  size="sm"
                  variant="soft"
                  onClick={() => setCertificate({
                    fileName: `cubing-awards-${season.year}-${winner.category}.png`,
                    card: {
                      title: t("awards.cert.title", { year: season.year }),
                      heading: t(person ? "awards.cert.heading" : "awards.cert.honourHeading"),
                      name: person?.displayName ?? winner.name ?? "",
                      award,
                      detail: value,
                      site: new URL(siteUrl()).host,
                    },
                  })}
                >
                  {t(person ? "awards.cert.make" : "awards.cert.honour")}
                </Button>
              );
              return person ? (
                <AwardPerson key={winner.id} person={person} detail={detail} action={button} />
              ) : (
                <li key={winner.id} className="flex items-center gap-3">
                  <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                    <Trophy />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-semibold text-ink">{winner.name}</span>
                    <span className="block text-xs text-muted">{detail}</span>
                  </span>
                  <div className="shrink-0">{button}</div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <CertificateDialog card={certificate?.card ?? null} fileName={certificate?.fileName ?? ""} onClose={() => setCertificate(null)} />
    </div>
  );
}
