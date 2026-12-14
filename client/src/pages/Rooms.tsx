import { LayoutSheet } from "@/components/common/LayoutSheet";
import { useLayoutPrefs, type BlockDef } from "@/lib/layoutPrefs";
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import type { TimerCompletion } from "@/components/common/SolveTimer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  PendingButton,
  RefreshIndicator,
  SkeletonCard, pageContainerClass, PageHeader } from "@/components/ui/StudioUI";
import {
  competitionErrorText,
  competitionEventLabel,
  competitionResultLabel,
  formatLabels,
  type RoomFormat,
} from "@/features/competition";
import {
  RemoveSpectatorDialog,
  RoomLobby,
  RoomRoundPanel,
  RoomSidebar,
  RoomSidebarSheet,
  roomPollInterval,
  useRoomEvents,
  type PendingSolve,
  type RemovalTarget,
} from "@/features/rooms";
import {
  DEFAULT_TIMER_EVENT,
  isTimerEventId,
  type TimerEventId,
} from "@/lib/timerEvents";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { useAsync } from "@/lib/useAsync";
import { LeaderboardTeaser } from "@/features/competition/components/LeaderboardTeaser";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/Button";
import { buttonClass } from "@/components/ui/Button";
import { requestSignIn } from "@/lib/signInRequest";
import { CompetitionTabs } from "@/components/common/CompetitionTabs";
import { ClipboardCheck, BoxArrowRight, LayoutGrid, MoreHorizontal, RotateCcw, Swords, Trash2 } from "@/components/ui/Icon";
import { RoundButton } from "@/components/ui/DesignSystem";
import { OptionsGroup, OptionsRow, OptionsSheet } from "@/components/common/OptionsSheet";

const ROOMS_PRESETS = ["focus", "balanced"] as const;
const ROOMS_LAYOUT_BLOCKS: readonly BlockDef[] = [{ id: "sidebar", presets: ["balanced", "analysis"] }];

export default function Rooms() {
  const { language, t } = useLanguage();
  const [location, setLocation] = useLocation();
  const code =
    location.match(/^\/rooms\/([A-Z0-9]+)/i)?.[1]?.toUpperCase() ?? "";
  const queryClient = useQueryClient();
  const trpc = useTRPC();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, {
    staleTime: 30_000,
    retry: false,
  }));
  const [name, setName] = useState("");
  const [eventId, setEventId] = useState<TimerEventId>(DEFAULT_TIMER_EVENT);
  const [format, setFormat] = useState<RoomFormat>("ao5");
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [multiBlindCubes, setMultiBlindCubes] = useState(2);
  const [joinCode, setJoinCode] = useState("");
  const [chat, setChat] = useState("");
  const [pendingMultiBlind, setPendingMultiBlind] =
    useState<PendingSolve | null>(null);
  const [multiBlindSolved, setMultiBlindSolved] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [removalTarget, setRemovalTarget] = useState<RemovalTarget | null>(
    null
  );
  const [removalReason, setRemovalReason] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [layoutOpen, setLayoutOpen] = useState(false);
  const layoutPrefs = useLayoutPrefs("rooms", ROOMS_LAYOUT_BLOCKS);
  const showSidebar = layoutPrefs.isVisible("sidebar");
  const copyInvite = useAsync(async () => {
    await navigator.clipboard?.writeText(
      `${window.location.origin}/rooms/${code}`
    );
  });
  const roomInput = useMemo(() => ({ code }), [code]);
  const mine = useQuery(trpc.competition.listMine.queryOptions(undefined, {
    enabled: Boolean(account.data),
    retry: false,
  }));
  const live = useRoomEvents(code, Boolean(account.data && code), () => {
    void queryClient.invalidateQueries(trpc.competition.state.queryFilter(roomInput));
    void queryClient.invalidateQueries(trpc.competition.listMine.queryFilter());
  });
  const roomQuery = useQuery(trpc.competition.state.queryOptions(roomInput, {
    enabled: Boolean(account.data && code),
    refetchInterval: code ? roomPollInterval(live) : false,
    retry: false,
  }));
  const refresh = async () => {
    if (code) await queryClient.invalidateQueries(trpc.competition.state.queryFilter(roomInput));
    await queryClient.invalidateQueries(trpc.competition.listMine.queryFilter());
  };
  const create = useMutation(trpc.competition.create.mutationOptions({
    onSuccess: room => setLocation(`/rooms/${room.code}`),
    onError: next => setError(competitionErrorText(next, t)),
  }));
  const join = useMutation(trpc.competition.join.mutationOptions({
    onSuccess: room => setLocation(`/rooms/${room.code}`),
    onError: next => setError(competitionErrorText(next, t)),
  }));
  const spectate = useMutation(trpc.competition.spectate.mutationOptions({
    onSuccess: room => setLocation(`/rooms/${room.code}`),
    onError: next => setError(competitionErrorText(next, t)),
  }));
  const leave = useMutation(trpc.competition.leave.mutationOptions({
    onSuccess: () => setLocation("/rooms"),
    onError: next => setError(competitionErrorText(next, t)),
  }));
  const deleteRoom = useMutation(trpc.competition.delete.mutationOptions({
    onSuccess: async () => {
      setLocation("/rooms");
      await queryClient.invalidateQueries(trpc.competition.listMine.queryFilter());
    },
    onError: next => setError(competitionErrorText(next, t)),
  }));
  const start = useMutation(trpc.competition.startRound.mutationOptions({
    onSuccess: async () => {
      setMessage(t("rooms.roundOpened"));
      await refresh();
    },
    onError: next => setError(competitionErrorText(next, t)),
  }));
  const finish = useMutation(trpc.competition.finish.mutationOptions({
    onSuccess: async () => {
      setMessage(t("rooms.roundFinished"));
      await refresh();
    },
    onError: next => setError(competitionErrorText(next, t)),
  }));
  const rematch = useMutation(trpc.competition.rematch.mutationOptions({
    onSuccess: room => setLocation(`/rooms/${room.code}`),
    onError: next => setError(competitionErrorText(next, t)),
  }));
  const submit = useMutation(trpc.competition.submit.mutationOptions({
    onSuccess: async () => {
      setPendingMultiBlind(null);
      setMessage(t("rooms.resultSubmitted"));
      await refresh();
    },
    onError: next => setError(competitionErrorText(next, t)),
  }));
  const send = useMutation(trpc.competition.sendMessage.mutationOptions({
    onSuccess: async () => {
      setChat("");
      await refresh();
    },
    onError: next => setError(competitionErrorText(next, t)),
  }));
  const grantModerator = useMutation(trpc.competition.grantModerator.mutationOptions({
    onSuccess: refresh,
    onError: next => setError(competitionErrorText(next, t)),
  }));
  const revokeModerator = useMutation(trpc.competition.revokeModerator.mutationOptions({
    onSuccess: refresh,
    onError: next => setError(competitionErrorText(next, t)),
  }));
  const removeSpectator = useMutation(trpc.competition.removeSpectator.mutationOptions({
    onSuccess: async () => {
      setRemovalTarget(null);
      setRemovalReason("");
      await refresh();
    },
    onError: next => setError(competitionErrorText(next, t)),
  }));
  useEffect(() => {
    setPendingMultiBlind(null);
    setMultiBlindSolved(0);
  }, [roomQuery.data?.activeRound?.id]);

  if (account.isLoading)
    return (
      <div className={pageContainerClass("default")}>
        <SkeletonCard lines={5} label={t("rooms.loadingAccount")} />
      </div>
    );
  if (!account.data)
    return (
      <div className={pageContainerClass("default")}>
        <CompetitionTabs active="rooms" />
        <PageHeader quiet className="mt-6" title={t("rooms.title")} description={t("rooms.lead")} />
        <div className="mx-auto max-w-xl rounded-card bg-surface px-4 py-5 text-center sm:px-6 sm:py-8">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
            <Swords className="text-2xl" aria-hidden="true" />
          </span>
          <h2 className="mt-3 text-lg font-semibold tracking-tight">{t("rooms.signIn.title")}</h2>
          <p className="mx-auto mb-0 mt-1 max-w-sm text-sm text-muted">{t("rooms.signInHint")}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={requestSignIn} className={buttonClass("primary", "md")}>
              {t("account.signIn")}
            </button>
            <Link href="/competition" className={buttonClass("soft", "md")}>
              {t("rooms.signIn.viewRankings")}
            </Link>
          </div>
        </div>
        <LeaderboardTeaser className="mt-6 max-sm:hidden" />
      </div>
    );
  if (!code)
    return (
      <div className={pageContainerClass("wide", "max-md:pb-2")}>
        <CompetitionTabs active="rooms" />
        <PageHeader quiet className="mt-6" title={t("rooms.title")} description={t("rooms.lead")} />
        <div>
        <RoomLobby
          name={name}
          onNameChange={setName}
          eventId={eventId}
          onEventIdChange={setEventId}
          format={format}
          onFormatChange={setFormat}
          maxPlayers={maxPlayers}
          onMaxPlayersChange={setMaxPlayers}
          multiBlindCubes={multiBlindCubes}
          onMultiBlindCubesChange={setMultiBlindCubes}
          joinCode={joinCode}
          onJoinCodeChange={setJoinCode}
          createPending={create.isPending}
          joinPending={join.isPending}
          myRooms={
            mine.data?.map(({ room }) => ({
              id: room.id,
              code: room.code,
              name: room.name,
              eventId: room.eventId,
              status: room.status,
              format: room.format,
            })) ?? []
          }
          myRoomsPending={mine.isLoading}
          onCreate={() =>
            create.mutate({
              name,
              eventId,
              format,
              maxPlayers,
              multiBlindCubes,
            })
          }
          onJoin={() => join.mutate({ code: joinCode })}
          error={error}
        />
        </div>
      </div>
    );

  const room = roomQuery.data;
  if (roomQuery.isLoading)
    return (
      <div className={pageContainerClass("default")}>
        <SkeletonCard lines={7} label={t("rooms.loadingRoom")} />
      </div>
    );
  if (!room)
    return (
      <div className={pageContainerClass("default")}>
        <div className="rounded-panel px-4 py-3 text-sm bg-surface-2 text-ink">
          <h1 className="text-lg font-semibold tracking-tight">
            {t("rooms.roomTitle", { code })}
          </h1>
          <p>{t("rooms.pickRole")}</p>
          <div className="flex gap-2">
            <PendingButton
              type="button"
              className={`${buttonClass("primary", "md")}`}
              pending={join.isPending}
              onClick={() => join.mutate({ code })}
            >
              {t("rooms.join")}
            </PendingButton>
            <RoundButton
              label={t("timer.moreOptions")}
              icon={<MoreHorizontal />}
              aria-haspopup="dialog"
              onClick={() => setActionsOpen(true)}
              className="sm:hidden"
            />
            <PendingButton
              type="button"
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold leading-none transition focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 bg-transparent text-primary hover:bg-primary-soft"
              pending={spectate.isPending}
              onClick={() => spectate.mutate({ code })}
            >
              {t("rooms.spectate")}
            </PendingButton>
          </div>
        </div>
      </div>
    );
  const event = isTimerEventId(room.room.eventId)
    ? room.room.eventId
    : DEFAULT_TIMER_EVENT;
  const isMultiBlind = event === "333mbf";
  const active = room.activeRound;
  const accountId = account.data?.id;
  const myPlayer = room.players.find(player => player.accountId === accountId);
  const submitted = Boolean(myPlayer?.currentResult);
  const canManageSpectators = room.isHost || room.isModerator;
  const onComplete = (completion: TimerCompletion) => {
    if (isMultiBlind) {
      setPendingMultiBlind(completion);
      setMultiBlindSolved(0);
      return;
    }
    submit.mutate({
      code,
      roundId: active!.id,
      elapsedMs: completion.elapsedMs,
      inspectionMs: completion.inspectionMs,
      penalty: completion.automaticPenalty,
    });
  };
  const latestModeration = room.moderationLogs.at(-1) ?? null;
  const moderationNotice = latestModeration
    ? t("rooms.sidebar.moderationNotice", {
        actor: latestModeration.actorDisplayName,
        target: latestModeration.targetDisplayName,
        reason: latestModeration.reason,
      })
    : null;
  const deleteCurrentRoom = () => setConfirmDelete(true);
  const playerCount = room.members.filter(member => member.role === "player").length;
  const submittedCount = room.players.filter(player => player.currentResult).length;
  const sidebar = (
    <RoomSidebar
      eventId={event}
      format={room.room.format}
      standings={room.standings}
      canManageSpectators={canManageSpectators}
      isHost={room.isHost}
      isModerator={room.isModerator}
      members={room.members}
      onlineSpectators={room.onlineSpectators}
      moderationNotice={moderationNotice}
      moderationLogs={room.moderationLogs}
      integrityFlags={room.integrityFlags}
      isSpectator={room.isSpectator}
      messages={room.messages}
      chat={chat}
      onChatChange={setChat}
      onSend={() => send.mutate({ code, content: chat })}
      sendPending={send.isPending}
      moderationPending={grantModerator.isPending || revokeModerator.isPending}
      onGrantModerator={accountId => grantModerator.mutate({ code, accountId })}
      onRevokeModerator={accountId => revokeModerator.mutate({ code, accountId })}
      onRemoveSpectator={setRemovalTarget}
      submittedCount={submittedCount}
      playerCount={playerCount}
      roundLimit={room.roundLimit}
    />
  );

  return (
    <>
      <div className={pageContainerClass("default")}>
        <CompetitionTabs active="rooms" />
        <div className="mb-4 mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-muted text-sm mb-2">
              {competitionEventLabel(event, language)} ·{" "}
              {formatLabels[room.room.format]} ·{" "}
              {room.roundLimit === null
                ? t("rooms.roundFree", { current: room.room.currentRound })
                : t("rooms.round", {
                    current: room.room.currentRound,
                    limit: room.roundLimit,
                  })}
            </p>
            <h1 className="mb-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              {room.room.name}
            </h1>
            {roomQuery.isFetching ? (
              <RefreshIndicator label={t("rooms.refreshing")} />
            ) : null}
            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-none tracking-wide bg-surface-3 text-ink">
              {t("rooms.spectatorCount", { count: room.onlineSpectatorCount })}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {active && room.canStartRound && (room.roundLimit === null || active.sequence < room.roundLimit) ? (
              <PendingButton
                type="button"
                className={buttonClass("soft", "sm")}
                pending={start.isPending}
                onClick={() => start.mutate({ code })}
              >
                {room.roundLimit === null ? t("rooms.round.newScramble") : t("rooms.round.next")}
              </PendingButton>
            ) : null}
            <RoundButton label={t("layout.open")} icon={<LayoutGrid />} aria-haspopup="dialog" onClick={() => setLayoutOpen(true)} className="max-lg:hidden" />
            <PendingButton
              type="button"
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold leading-none transition focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 bg-transparent text-primary hover:bg-primary-soft px-3 py-1.5 text-xs max-sm:hidden"
              pending={copyInvite.pending}
              onClick={() => void copyInvite.run()}
            >
              {t("rooms.copyInvite")}
            </PendingButton>
            {room.isHost && room.room.status === "finished" && room.room.format !== "free" ? (
              <PendingButton
                type="button"
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold leading-none transition focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 bg-success text-on-success hover:brightness-95 px-3 py-1.5 text-xs max-sm:hidden"
                pending={rematch.isPending}
                onClick={() => rematch.mutate({ code })}
              >
                {t("rooms.rematch")}
              </PendingButton>
            ) : null}
            {room.isHost && room.room.status !== "active" ? (
              <Button
                variant="danger"
                size="sm"
                type="button"
                className="max-sm:hidden"
                onClick={deleteCurrentRoom}
              >
                {t("rooms.delete")}
              </Button>
            ) : null}
            {!room.isHost || room.room.format === "free" ? (
              <PendingButton
                type="button"
                className={`${buttonClass("secondary", "sm")} max-sm:hidden`}
                pending={leave.isPending}
                onClick={() => leave.mutate({ code })}
              >
                {t("rooms.leave")}
              </PendingButton>
            ) : null}
          </div>
        </div>
        {room.isSpectator ? (
          <div className="rounded-panel px-4 py-3 text-sm bg-info-soft text-ink">
            {t("rooms.spectatorNoticePrefix")}{" "}
            <strong>
              {room.isModerator
                ? t("rooms.role.moderator")
                : t("rooms.role.spectator")}
            </strong>
            . {t("rooms.spectatorNoticeAction")}{" "}
            {room.isModerator
              ? t("rooms.ability.moderator")
              : t("rooms.ability.spectator")}
          </div>
        ) : null}
        <div className="grid grid-cols-12 items-start gap-4">
          <section className={showSidebar ? "col-span-12 lg:col-span-8" : "col-span-12"}>
            <RoomRoundPanel
              status={room.room.status}
              isHost={room.isHost}
              isSpectator={room.isSpectator}
              roundLimit={room.roundLimit}
              freePlay={room.room.format === "free"}
              canStart={room.canStartRound}
              currentRound={room.room.currentRound}
              eventId={event}
              multiBlindCubes={room.room.multiBlindCubes}
              activeRound={active}
              submitted={submitted}
              myResultLabel={competitionResultLabel(
                myPlayer?.currentResult,
                event,
                t
              )}
              pendingMultiBlind={pendingMultiBlind}
              multiBlindSolved={multiBlindSolved}
              onMultiBlindSolvedChange={setMultiBlindSolved}
              onComplete={onComplete}
              onStartRound={() => start.mutate({ code })}
              onFinish={() => finish.mutate({ code })}
              onSubmitMultiBlind={() =>
                submit.mutate({
                  code,
                  roundId: active!.id,
                  elapsedMs: pendingMultiBlind!.elapsedMs,
                  inspectionMs: pendingMultiBlind!.inspectionMs,
                  penalty: pendingMultiBlind!.automaticPenalty,
                  multiBlind: {
                    attempted: room.room.multiBlindCubes,
                    solved: multiBlindSolved,
                  },
                })
              }
              startPending={start.isPending}
              finishPending={finish.isPending}
              submitPending={submit.isPending}
              submittedCount={submittedCount}
              playerCount={playerCount}
            />
          </section>
          {showSidebar ? <aside className="col-span-12 hidden lg:col-span-4 lg:block">{sidebar}</aside> : null}
        </div>
        <RoomSidebarSheet submittedCount={submittedCount} playerCount={playerCount}>
          {sidebar}
        </RoomSidebarSheet>
        {message ? (
          <div className="rounded-panel px-4 py-3 text-sm bg-success-soft text-ink mt-6">
            {message}
          </div>
        ) : null}
        {error ? (
          <div className="rounded-panel px-4 py-3 text-sm bg-danger-soft text-ink mt-6">
            {error}
          </div>
        ) : null}
      </div>
      <LayoutSheet
        open={layoutOpen}
        onOpenChange={setLayoutOpen}
        title={t("rooms.layout.title")}
        preset={layoutPrefs.layout.preset}
        presets={ROOMS_PRESETS}
        blocks={[]}
        extraToggles={layoutPrefs.orderedDefs.map(def => ({ id: def.id, label: t(`rooms.layout.${def.id}`), visible: layoutPrefs.isVisible(def.id) }))}
        onPreset={layoutPrefs.setPreset}
        onToggle={layoutPrefs.setVisible}
        onReorder={layoutPrefs.setOrder}
        onReset={layoutPrefs.reset}
        custom={layoutPrefs.custom}
        device={layoutPrefs.device}
      />
      <OptionsSheet open={actionsOpen} onOpenChange={setActionsOpen} title={t("rooms.options.title")}>
        <OptionsGroup title={t("rooms.options.room")}>
          <OptionsRow
            icon={<ClipboardCheck aria-hidden="true" />}
            label={t("rooms.copyInvite")}
            onClick={() => {
              setActionsOpen(false);
              void copyInvite.run();
            }}
          />
          {room.isHost && room.room.status === "finished" && room.room.format !== "free" ? (
            <OptionsRow
              icon={<RotateCcw aria-hidden="true" />}
              label={t("rooms.rematch")}
              onClick={() => {
                setActionsOpen(false);
                rematch.mutate({ code });
              }}
            />
          ) : null}
          {!room.isHost || room.room.format === "free" ? (
            <OptionsRow
              icon={<BoxArrowRight aria-hidden="true" />}
              label={t("rooms.leave")}
              onClick={() => {
                setActionsOpen(false);
                leave.mutate({ code });
              }}
            />
          ) : null}
          {room.isHost && room.room.status !== "active" ? (
            <OptionsRow
              icon={<Trash2 aria-hidden="true" />}
              label={t("rooms.delete")}
              onClick={() => {
                setActionsOpen(false);
                deleteCurrentRoom();
              }}
            />
          ) : null}
        </OptionsGroup>
      </OptionsSheet>
      <RemoveSpectatorDialog
        open={Boolean(removalTarget)}
        targetName={removalTarget?.displayName ?? ""}
        reason={removalReason}
        onReasonChange={setRemovalReason}
        onConfirm={() => {
          if (!removalTarget) return;
          removeSpectator.mutate({
            code,
            accountId: removalTarget.accountId,
            reason: removalReason.trim(),
          });
        }}
        onClose={() => {
          setRemovalTarget(null);
          setRemovalReason("");
        }}
        pending={removeSpectator.isPending}
      />
      <ConfirmDialog
        open={confirmDelete}
        title={t("rooms.deleteConfirmTitle")}
        description={t("rooms.deleteConfirmDetail")}
        confirmLabel={t("rooms.deleteConfirmAction")}
        tone="danger"
        pending={deleteRoom.isPending}
        onConfirm={() => deleteRoom.mutate({ code })}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}
