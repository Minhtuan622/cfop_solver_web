import { Link } from "wouter";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { PendingButton } from "@/components/ui/StudioUI";
import { competitionEventLabel, formatLabels, type RoomFormat } from "@/features/competition";
import { useLanguage } from "@/contexts/LanguageContext";

type Preview = {
  name: string;
  eventId: string;
  format: string;
  hostName: string | null;
  playerCount: number;
  closed: "finished" | "started" | "full" | null;
};

type Props = {
  code: string;
  preview: Preview | undefined;
  missing: boolean;
  error: string;
  joinPending: boolean;
  spectatePending: boolean;
  onJoin: () => void;
  onSpectate: () => void;
};

/** Màn đầu tiên của người mở link mời: phòng nào, của ai, còn vào thi được không. */
export function RoomInviteCard({ code, preview, missing, error, joinPending, spectatePending, onJoin, onSpectate }: Props) {
  const { language, t } = useLanguage();
  const closed = preview?.closed ?? null;
  const formatLabel = preview && preview.format in formatLabels ? formatLabels[preview.format as RoomFormat] : null;
  return (
    <section className="mx-auto flex max-w-xl flex-col gap-3 rounded-card bg-surface px-4 py-5 sm:px-6 sm:py-8">
      <h1 className="m-0 break-words text-lg font-semibold tracking-tight text-ink">
        {missing ? t("rooms.invite.missing", { code }) : (preview?.name ?? t("rooms.roomTitle", { code }))}
      </h1>
      {missing ? (
        <>
          <p className="m-0 text-sm text-muted">{t("rooms.invite.missingHint")}</p>
          <Link href="/rooms" className="self-start text-sm font-semibold text-primary">
            {t("rooms.invite.otherCode")}
          </Link>
        </>
      ) : (
        <>
          {preview ? (
            <p className="m-0 text-sm text-muted">
              {[competitionEventLabel(preview.eventId, language), formatLabel, t("rooms.roomTitle", { code })].filter(Boolean).join(" · ")}
              {preview.hostName ? (
                <span className="block">{t("rooms.invite.host", { name: preview.hostName, count: preview.playerCount })}</span>
              ) : null}
            </p>
          ) : null}
          <p className="m-0 text-sm text-ink">{t(closed ? `rooms.invite.${closed}` : "rooms.pickRole")}</p>
          <div className="flex flex-wrap gap-2">
            {closed ? null : (
              <PendingButton variant="primary" size="md" pending={joinPending} onClick={onJoin}>
                {t("rooms.join")}
              </PendingButton>
            )}
            <PendingButton variant={closed ? "primary" : "outline"} size="md" pending={spectatePending} onClick={onSpectate}>
              {closed === "finished" ? t("rooms.invite.results") : t("rooms.spectate")}
            </PendingButton>
          </div>
          {error ? <ErrorNote>{error}</ErrorNote> : null}
        </>
      )}
    </section>
  );
}
