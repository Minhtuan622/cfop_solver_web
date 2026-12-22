import { useState } from "react";
import { ChevronDown } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { useAsync } from "@/lib/useAsync";
import { standingsText } from "../lib/standingsText";
import {
  competitionResultLabel,
  formatDescriptionKey,
  type RoomFormat,
} from "@/features/competition";
import { PendingButton } from "@/components/ui/StudioUI";
import { translateServerText } from "@/lib/apiError";
import { formatSolveTime } from "@/lib/solveHistory";
import type { TimerEventId } from "@/lib/timerEvents";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import { RoomMemberRoster } from "./RoomMemberRoster";
import { Textarea } from "@/components/ui/FormControls";
import { buttonClass } from "@/components/ui/Button";
import type {
  RemovalTarget,
  RoomMember,
  RoomIntegrityEntry,
  RoomMessage,
  RoomModerationEntry,
  RoomStanding,
} from "../lib/roomTypes";

type Props = {
  eventId: TimerEventId;
  format: RoomFormat;
  standings: RoomStanding[];
  canManageSpectators: boolean;
  isHost: boolean;
  isModerator: boolean;
  members: RoomMember[];
  onlineSpectators: RoomMember[];
  moderationNotice: string | null;
  moderationLogs: RoomModerationEntry[];
  integrityFlags: RoomIntegrityEntry[];
  isSpectator: boolean;
  messages: RoomMessage[];
  chat: string;
  onChatChange: (value: string) => void;
  onSend: () => void;
  sendPending: boolean;
  moderationPending: boolean;
  onGrantModerator: (accountId: number) => void;
  onRevokeModerator: (accountId: number) => void;
  onRemoveSpectator: (target: RemovalTarget) => void;
  submittedCount: number;
  playerCount: number;
  /** Số lượt tối đa của thể thức, `null` với Multiplayer. */
  roundLimit: number | null;
  /** Dòng đầu của bảng điểm khi chép ra. */
  title: string;
};

export function RoomSidebar({
  eventId,
  format,
  standings,
  canManageSpectators,
  isHost,
  isModerator,
  members,
  onlineSpectators,
  moderationNotice,
  moderationLogs,
  integrityFlags,
  isSpectator,
  messages,
  chat,
  onChatChange,
  onSend,
  sendPending,
  moderationPending,
  onGrantModerator,
  onRevokeModerator,
  onRemoveSpectator,
  submittedCount,
  playerCount,
  roundLimit,
  title,
}: Props) {
  const { language, t } = useLanguage();
  const isMultiBlind = eventId === "333mbf";
  const copyStandings = useAsync(async () => {
    const text = standingsText(
      title,
      standings,
      isMultiBlind ? player => competitionResultLabel(player.lastResult, eventId, t) : undefined
    );
    await navigator.clipboard.writeText(text);
    setCopiedText(text);
  });
  const [copiedText, setCopiedText] = useState("");
  const copied = copiedText !== "" && copiedText === standingsText(title, standings, isMultiBlind ? player => competitionResultLabel(player.lastResult, eventId, t) : undefined);
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-card bg-surface p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="mb-0 text-base font-semibold tracking-tight">{t("rooms.sidebar.standings")}</h2>
          <span className="text-xs text-muted">
            {t("rooms.sheet.summary", { done: submittedCount, total: playerCount })}
          </span>
        </div>
        <p className="mb-0 mt-1 text-xs text-muted">
          {isMultiBlind ? t("rooms.sidebar.standingsRule") : t(formatDescriptionKey[format])}
        </p>
        {standings.length ? (
          <ol className="m-0 mt-3 flex list-none flex-col gap-1 p-0">
            {standings.map((player, index) => (
              <li
                key={player.accountId}
                className={cn(
                  "flex items-center gap-3 rounded-panel px-3 py-2.5 text-sm",
                  index === 0 ? "bg-primary-soft" : "bg-surface-2"
                )}
              >
                <span
                  className={cn(
                    "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    index === 0 ? "bg-ink text-canvas" : "bg-surface text-muted"
                  )}
                >
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold text-ink">{player.displayName}</span>
                {eventId !== "333mbf" ? (
                  <span className="shrink-0 text-right">
                    <strong className="block tabular-nums text-ink">
                      {typeof player.score === "number"
                        ? formatSolveTime(player.score)
                        : player.score === null
                          ? "DNF"
                          : "—"}
                    </strong>
                    <small className="block text-xs text-muted">
                      {roundLimit === null
                        ? t("rooms.sidebar.freeStanding", {
                            solves: player.solves ?? 0,
                            best: player.best ? formatSolveTime(player.best) : "—",
                          })
                        : t("rooms.sidebar.formatStanding", {
                            solves: player.solves ?? 0,
                            limit: roundLimit,
                            best: player.best ? formatSolveTime(player.best) : "—",
                          })}
                    </small>
                  </span>
                ) : (
                  <strong className="tabular-nums text-ink">
                    {competitionResultLabel(player.lastResult, eventId, t)}
                  </strong>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mb-0 mt-3 text-sm text-muted">{t("rooms.sidebar.noResults")}</p>
        )}
        {standings.length ? (
          <Button variant="ghost" size="sm" type="button" className="mt-2" onClick={() => void copyStandings.run()}>
            {t(copied ? "rooms.sidebar.copied" : "rooms.sidebar.copyStandings")}
          </Button>
        ) : null}
      </section>
      {isSpectator ? (
        <div className="rounded-card bg-surface">
          <div className="p-5 sm:p-6 text-muted text-sm">
            {t("rooms.sidebar.spectatorNote")}
          </div>
        </div>
      ) : (
        <div className="rounded-card bg-surface">
          <div className="p-5 sm:p-6">
            <h2 className="text-base font-semibold tracking-tight">
              {t("rooms.sidebar.chat")}
            </h2>
            <div className="mb-4 max-h-56 overflow-y-auto bg-transparent">
              {messages.map(chatItem => (
                <div key={chatItem.id} className="block px-4 py-3 text-sm px-0">
                  <strong className="text-sm">{chatItem.displayName}</strong>
                  <p className="mb-0 break-words">
                    {translateServerText(chatItem.content, t) ??
                      chatItem.content}
                  </p>
                </div>
              ))}
            </div>
            <form
              onSubmit={form => {
                form.preventDefault();
                onSend();
              }}
            >
              <Textarea
                rows={2}
                value={chat}
                maxLength={500}
                onKeyDown={event => {
                  // Enter gửi, Shift+Enter xuống dòng; bỏ qua Enter đang chốt chữ của bộ gõ.
                  if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
                  event.preventDefault();
                  if (chat.trim() && !sendPending) onSend();
                }}
                onChange={input => onChatChange(input.target.value)}
                placeholder={t("rooms.sidebar.chatPlaceholder")}
              />
              <div className="text-right mt-2">
                <PendingButton
                  className={`${buttonClass("primary", "sm")}`}
                  disabled={!chat.trim()}
                  pending={sendPending}
                >
                  {t("rooms.sidebar.send")}
                </PendingButton>
              </div>
            </form>
          </div>
        </div>
      )}
      <details className="group rounded-card bg-surface">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-base font-semibold tracking-tight">
          {t("rooms.sidebar.membersSummary", {
            players: members.filter(member => member.role !== "spectator").length,
            spectators: onlineSpectators.length,
          })}
          <ChevronDown
            aria-hidden="true"
            className="shrink-0 text-base text-muted transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="px-5 pb-5">
          {canManageSpectators ? (
            <p className="text-sm text-muted">{isHost ? t("rooms.sidebar.manageHint") : t("rooms.sidebar.supportHint")}</p>
          ) : null}
          <RoomMemberRoster
            members={members}
            onlineSpectators={onlineSpectators}
            host={isHost}
            moderator={isModerator}
            grant={onGrantModerator}
            revoke={onRevokeModerator}
            remove={onRemoveSpectator}
            notice={moderationNotice}
            moderationPending={moderationPending}
          />
        </div>
      </details>
      {canManageSpectators ? (
        <details className="group rounded-card bg-surface ">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-base font-semibold tracking-tight sm:px-6">
            {t("rooms.sidebar.moderationLog")}
            <ChevronDown
              aria-hidden="true"
              className="text-base text-muted transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="px-5 pb-5 sm:px-6 sm:pb-6">
            <p className="text-muted text-sm">
              {t("rooms.sidebar.moderationHint")}
            </p>
            {moderationLogs.length ? (
              <ol className="overflow-hidden rounded-panel bg-surface list-decimal pl-6">
                {moderationLogs.map(entry => (
                  <li key={entry.id} className="block px-4 py-3 text-sm">
                    <strong>{entry.actorDisplayName}</strong>{" "}
                    {t("rooms.sidebar.moderationVerb")}{" "}
                    <strong>{entry.targetDisplayName}</strong>
                    <small className="block text-muted mt-1">
                      {t("rooms.sidebar.moderationReason", {
                        reason: entry.reason,
                      })}{" "}
                      ·{" "}
                      {new Date(entry.createdAt).toLocaleString(
                        language === "vi" ? "vi-VN" : "en-US"
                      )}
                    </small>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-muted text-sm mb-0">
                {t("rooms.sidebar.noModeration")}
              </p>
            )}
          </div>
        </details>
      ) : null}
      {canManageSpectators ? (
        <details className="group rounded-card bg-surface ">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-base font-semibold tracking-tight sm:px-6">
            {t("rooms.integrity.title")}
            {integrityFlags.length ? (
              <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-semibold text-ink">
                {integrityFlags.length}
              </span>
            ) : null}
            <ChevronDown
              aria-hidden="true"
              className="ml-auto text-base text-muted transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="px-5 pb-5 sm:px-6 sm:pb-6">
            <p className="text-muted text-sm">{t("rooms.integrity.hint")}</p>
            {integrityFlags.length ? (
              <ul className="list-none p-0 m-0 flex flex-col gap-2">
                {integrityFlags.map(entry => (
                  <li
                    key={`${entry.accountId}-${entry.roundSequence}`}
                    className="rounded-panel bg-surface-2 px-4 py-3 text-sm"
                  >
                    <strong>{entry.displayName}</strong>{" "}
                    {t("rooms.integrity.round", {
                      round: entry.roundSequence,
                      result: competitionResultLabel(entry, eventId, t),
                    })}
                    <small className="block text-muted mt-1">
                      {entry.flags
                        .map(flag => t(`rooms.integrity.flag.${flag}`))
                        .join(" · ")}
                    </small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted text-sm mb-0">
                {t("rooms.integrity.none")}
              </p>
            )}
          </div>
        </details>
      ) : null}
    </div>
  );
}
