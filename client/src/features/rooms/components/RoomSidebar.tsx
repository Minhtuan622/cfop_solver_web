import { formatDateTime, localeOf } from "@/lib/locale";
import { CopyStandingsButton } from "./CopyStandingsButton";
import { ChevronDown } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { useState } from "react";
import { ReportDialog } from "@/features/community";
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
import type {
  RemovalTarget,
  RoomMember,
  RoomIntegrityEntry,
  RoomMessage,
  RoomModerationEntry,
  RoomStanding,
} from "../lib/roomTypes";
import { EmptyState } from "@/components/ui/StudioFeedback";
import { Badge } from "@/components/ui/Badge";
import { RankMark } from "@/components/ui/RankMark";

type Props = {
  eventId: TimerEventId;
  format: RoomFormat;
  standings: RoomStanding[];
  /** Phòng đã kết thúc: bảng chung cuộc nằm giữa trang. */
  hideStandings?: boolean;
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
  /** Tài khoản đang xem, để không mời báo cáo chính câu của mình. */
  viewerId: number;
  /** Khách không báo cáo được (cần tài khoản). */
  canReport?: boolean;
  /** Chỉ chủ phòng Multiplayer: mời một người chơi ra. */
  onRemovePlayer?: (target: RemovalTarget) => void;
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
  hideStandings = false,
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
  viewerId,
  canReport = true,
  onRemovePlayer,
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
  const [reported, setReported] = useState<RoomMessage | null>(null);
  const { language, t } = useLanguage();
  const isMultiBlind = eventId === "333mbf";
  return (
    <div className="flex flex-col gap-4">
      {hideStandings ? null : (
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
                <RankMark rank={index + 1} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{player.displayName}</span>
                  {eventId !== "333mbf" ? (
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
                  ) : null}
                </span>
                <strong className="shrink-0 tabular-nums text-ink">
                  {eventId === "333mbf"
                    ? competitionResultLabel(player.lastResult, eventId, t)
                    : typeof player.score === "number"
                      ? formatSolveTime(player.score)
                      : player.score === null
                        ? "DNF"
                        : "—"}
                </strong>
              </li>
            ))}
          </ol>
        ) : (
          <EmptyState compact title={t("rooms.sidebar.noResults")} />
        )}
        {standings.length ? <CopyStandingsButton eventId={eventId} standings={standings} title={title} /> : null}
      </section>
      )}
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
            <div className="mb-4 max-h-56 overflow-y-auto bg-transparent empty:hidden">
              {messages.map(chatItem => (
                <div key={chatItem.id} className="block px-4 py-3 text-sm px-0">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="min-w-0 truncate text-sm">{chatItem.displayName}</strong>
                    {!canReport || chatItem.accountId === viewerId ? null : (
                      <Button type="button" variant="link" size="xs" className="shrink-0 p-0 text-muted no-underline" onClick={() => setReported(chatItem)}>
                        {t("community.report.action")}
                      </Button>
                    )}
                  </div>
                  <p className="mb-0 break-words">
                    {translateServerText(chatItem.content, t) ??
                      chatItem.content}
                  </p>
                </div>
              ))}
            </div>
            {reported ? (
              <ReportDialog open targetType="roomMessage" targetId={reported.id} name={reported.displayName} onClose={() => setReported(null)} />
            ) : null}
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
                  variant="primary" size="sm"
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
            viewerId={viewerId}
            removePlayer={onRemovePlayer}
            notice={moderationNotice}
            moderationPending={moderationPending}
          />
        </div>
      </details>
      {canManageSpectators && moderationLogs.length ? (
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
                    {formatDateTime(entry.createdAt, localeOf(language))}
                  </small>
                </li>
              ))}
            </ol>
          </div>
        </details>
      ) : null}
      {canManageSpectators ? (
        <details className="group rounded-card bg-surface ">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-base font-semibold tracking-tight sm:px-6">
            {t("rooms.integrity.title")}
            {integrityFlags.length ? (
              <Badge tone="warning">
                {integrityFlags.length}
              </Badge>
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
              <EmptyState compact title={t("rooms.integrity.none")} />
            )}
          </div>
        </details>
      ) : null}
    </div>
  );
}
