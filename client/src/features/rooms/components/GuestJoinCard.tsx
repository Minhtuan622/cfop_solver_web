import { useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/Button";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { Input } from "@/components/ui/FormControls";
import { Field, PendingButton } from "@/components/ui/StudioUI";
import { competitionEventLabel } from "@/features/competition";
import { useLanguage } from "@/contexts/LanguageContext";
import { requestSignIn } from "@/lib/signInRequest";
import { GUEST_NICKNAME_MAX, GUEST_NICKNAME_MIN } from "../../../../../shared/roomGuest";

type Preview = {
  name: string;
  eventId: string;
  format: string;
  hostName: string | null;
  playerCount: number;
  closed: "finished" | "started" | "full" | null;
  guestsAllowed?: boolean;
};

type Props = {
  code: string;
  preview: Preview | undefined;
  missing: boolean;
  error: string;
  pending: boolean;
  onJoin: (nickname: string) => void;
};

/** Khách mở link mời: phòng Multiplayer thì đặt biệt danh rồi vào, phòng Thi đấu thì phải đăng nhập. */
export function GuestJoinCard({ code, preview, missing, error, pending, onJoin }: Props) {
  const { language, t } = useLanguage();
  const [nickname, setNickname] = useState("");
  const free = preview?.format === "free";
  const closed = preview?.closed ?? null;
  const canPlay = free && preview?.guestsAllowed && !closed;
  const title = missing
    ? t("rooms.invite.missing", { code })
    : preview?.name || t("rooms.roomTitle", { code });
  const message = missing
    ? t("rooms.invite.missingHint")
    : canPlay
      ? t("rooms.guest.joinHint")
      : free && closed
        ? t(`rooms.invite.${closed}`)
        : free && preview && !preview.guestsAllowed
          ? t("rooms.guest.closed")
          : t("rooms.invite.signInHint");
  return (
    <section className="mx-auto flex max-w-xl flex-col gap-3 rounded-card bg-surface px-4 py-5 sm:px-6 sm:py-8">
      <h1 className="m-0 break-words text-lg font-semibold tracking-tight text-ink">{title}</h1>
      {preview && !missing ? (
        <p className="m-0 text-sm text-muted">
          {[competitionEventLabel(preview.eventId, language), free ? "Multiplayer" : null, t("rooms.roomTitle", { code })].filter(Boolean).join(" · ")}
          {preview.hostName ? <span className="block">{t("rooms.invite.host", { name: preview.hostName, count: preview.playerCount })}</span> : null}
        </p>
      ) : null}
      <p className="m-0 text-sm text-ink">{message}</p>
      {canPlay ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={form => {
            form.preventDefault();
            onJoin(nickname);
          }}
        >
          <Field id="guest-nickname" label={t("rooms.guest.nickname")} required className="min-w-32 flex-1">
            <Input
              id="guest-nickname"
              required
              minLength={GUEST_NICKNAME_MIN}
              maxLength={GUEST_NICKNAME_MAX}
              autoComplete="nickname"
              value={nickname}
              onChange={input => setNickname(input.target.value)}
            />
          </Field>
          <PendingButton variant="primary" size="md" className="mb-px shrink-0" pending={pending}>
            {t("rooms.guest.join")}
          </PendingButton>
        </form>
      ) : null}
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <div className="flex flex-wrap items-center gap-3">
        {missing ? (
          <Link href="/rooms" className="text-sm font-semibold text-primary">
            {t("rooms.invite.otherCode")}
          </Link>
        ) : (
          <Button type="button" variant={canPlay ? "link" : "primary"} size="md" onClick={requestSignIn}>
            {canPlay ? t("rooms.guest.orSignIn") : t("account.signIn")}
          </Button>
        )}
      </div>
    </section>
  );
}
