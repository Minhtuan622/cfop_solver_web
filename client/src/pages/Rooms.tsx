import { publicOrigin, writeGuestToken } from "@/lib/nativeApp";
import { copyText } from "@/lib/copyText";
import { PageOptions, type PageLayoutOptions } from "@/components/common/PageOptions";
import { StatusFeedback } from "@/components/ui/StudioFeedback";
import { useLayoutPrefs, type BlockDef } from "@/lib/layoutPrefs";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { trpcCode } from "@/lib/apiError";
import { useTabFlag } from "@/lib/useTabFlag";
import { Link, useLocation } from "wouter";
import type { TimerCompletion } from "@/components/common/SolveTimer";
import { buttonClass } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  PendingButton,
  SkeletonCard, pageContainerClass, PageHeader } from "@/components/ui/StudioUI";
import {
  competitionErrorText,
  competitionEventLabel,
  competitionResultLabel,
  formatDescriptionKey,
  formatLabels,
  type RoomFormat,
} from "@/features/competition";
import {
  RemoveSpectatorDialog,
  FinalStandings,
  GuestJoinCard,
  GuestLobby,
  RoomInviteCard,
  RoomLobby,
  RoomRoundPanel,
  RoomSidebar,
  RoomSidebarSheet,
  loadRoomPrefs,
  saveRoomPrefs,
  sortRoundResults,
  roomPollInterval,
  ROOM_POLL_FALLBACK_MS,
  useRoomEvents,
  type RemovalTarget,
} from "@/features/rooms";
import {
  DEFAULT_TIMER_EVENT,
  isTimerEventId,
  type TimerEventId,
} from "@/lib/timerEvents";
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { useAsync } from "@/lib/useAsync";
import { useSolveDraft } from "@/lib/useSolveDraft";
import { loadSolveDraft } from "@/lib/solveDraft";
import { LeaderboardTeaser } from "@/features/competition/components/LeaderboardTeaser";
import { useLanguage } from "@/contexts/LanguageContext";
import { findRematch } from "../../../shared/roomRematch";
import { cn } from "@/lib/utils";
import { requestSignIn } from "@/lib/signInRequest";
import { ClipboardCheck, BoxArrowRight, Swords, Trash2, UserPlus, Users, Bluetooth } from "@/components/ui/Icon";
import { InviteFriendsDialog } from "@/features/community";
import { OptionsGroup, OptionsRow } from "@/components/common/OptionsSheet";
import { Badge } from "@/components/ui/Badge";

const isRefusal = (error: unknown) =>
  ["BAD_REQUEST", "CONFLICT", "FORBIDDEN"].includes((error as { data?: { code?: string } } | null)?.data?.code ?? "");

// Query can retain a prior room snapshot through failed refetches. Remember
// confirmed refusal only for that exact cached object/viewer, even across a
// page remount; a weak key does not retain the snapshot or persist to storage.
type RoomAccessReceipt = { viewerId: number; error: unknown; dataUpdatedAt: number };
const roomAccessReceipts = new WeakMap<object, RoomAccessReceipt>();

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
  // Để trống tên vẫn tạo được phòng ngay, khỏi phải gõ.
  const defaultRoomName = t("rooms.lobby.defaultName", { name: account.data?.displayName ?? "" }).trim().slice(0, 80);
  const [name, setName] = useState("");
  const [savedPrefs] = useState(loadRoomPrefs);
  const [eventId, setEventId] = useState<TimerEventId>(savedPrefs.eventId ?? DEFAULT_TIMER_EVENT);
  const [format, setFormat] = useState<RoomFormat>(savedPrefs.format ?? "ao5");
  const [maxPlayers, setMaxPlayers] = useState(savedPrefs.maxPlayers ?? 8);
  const [multiBlindCubes, setMultiBlindCubes] = useState(2);
  const [joinCode, setJoinCode] = useState("");
  const [chatDraft, setChatDraft] = useState<{ scope: string; text: string } | null>(null);
  const [chatError, setChatError] = useState<{ scope: string; text: string } | null>(null);
  const [multiBlindSolved, setMultiBlindSolved] = useState(0);
  const [devicesOpen, setDevicesOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [removalTarget, setRemovalTarget] = useState<RemovalTarget | null>(
    null
  );
  const [removalReason, setRemovalReason] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [kickTarget, setKickTarget] = useState<RemovalTarget | null>(null);
  /** Khách chỉ mở kênh cập nhật trực tiếp sau khi đã ở trong phòng. */
  const [guestRoomCode, setGuestRoomCode] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  /** Đang hỏi lại trước khi mở lượt mới vì còn người chưa nộp. */
  const [confirmNext, setConfirmNext] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  // Chỗ trên hàng tiêu đề cho nút bảng điểm khi điện thoại xoay ngang.
  const [sheetSlot, setSheetSlot] = useState<HTMLDivElement | null>(null);
  const layoutPrefs = useLayoutPrefs("rooms", ROOMS_LAYOUT_BLOCKS);
  const showSidebar = layoutPrefs.isVisible("sidebar");
  const copyInvite = useAsync(async () => {
    if (!(await copyText(`${publicOrigin()}/rooms/${code}`))) throw new Error("copy failed");
  });
  const [inviteSentFor, setInviteSentFor] = useState("");
  // Điện thoại mở bảng chia sẻ của máy; nơi không có thì chép link.
  const sendInvite = useAsync(async () => {
    const url = `${publicOrigin()}/rooms/${code}`;
    if (typeof navigator.share === "function") await navigator.share({ url });
    else if (!(await copyText(url))) throw new Error("copy failed");
    setInviteSentFor(code);
  });
  const roomInput = useMemo(() => ({ code }), [code]);
  const [waitingRematch, setWaitingRematch] = useState(false);
  const mine = useQuery(trpc.competition.listMine.queryOptions(undefined, {
    enabled: Boolean(account.data),
    retry: false,
    // Không có kênh cập nhật trực tiếp thì hỏi lại định kỳ để thấy phòng đấu lại.
    refetchInterval: waitingRematch ? ROOM_POLL_FALLBACK_MS : false,
  }));
  const live = useRoomEvents(code, Boolean(code && (account.data || guestRoomCode === code)), () => {
    void queryClient.invalidateQueries(trpc.competition.state.queryFilter(roomInput));
    void queryClient.invalidateQueries(trpc.competition.listMine.queryFilter());
  });
  const roomQuery = useQuery(trpc.competition.state.queryOptions(roomInput, {
    // Khách cũng hỏi: đã giữ chỗ trong phòng Multiplayer thì máy chủ trả phòng.
    enabled: Boolean(code && (account.data || account.data === null)),
    refetchInterval: code ? roomPollInterval(live) : false,
    retry: false,
  }));
  const rawRoom = roomQuery.data;
  const viewerId: number | undefined = account.data?.id ?? rawRoom?.viewerId;
  useEffect(() => {
    setGuestRoomCode(!account.data && rawRoom ? code : "");
  }, [account.data, rawRoom, code]);
  const receipt = rawRoom && viewerId !== undefined ? roomAccessReceipts.get(rawRoom) : undefined;
  const priorRefusal = receipt?.viewerId === viewerId ? receipt : undefined;
  const roomDataUpdatedAt = roomQuery.dataUpdatedAt ?? 0;
  const stateErrorCode = trpcCode(roomQuery.error);
  const terminalStateError = rawRoom && roomQuery.isError &&
    (stateErrorCode === "FORBIDDEN" || stateErrorCode === "NOT_FOUND") ? roomQuery.error : null;
  const accessError = terminalStateError ??
    (priorRefusal && roomDataUpdatedAt <= priorRefusal.dataUpdatedAt ? priorRefusal.error : null);
  // Tên khách luôn kèm chữ "khách" để không nhầm với tài khoản.
  const room = useMemo(() => {
    if (accessError || !rawRoom) return undefined;
    const named = <T extends { displayName: string; isGuest?: boolean }>(person: T): T =>
      person.isGuest ? { ...person, displayName: `${person.displayName} (${t("rooms.guest.tag")})` } : person;
    return {
      ...rawRoom,
      members: rawRoom.members.map(named),
      players: rawRoom.players.map(named),
      standings: rawRoom.standings.map(named),
      messages: rawRoom.messages.map(named),
      onlineSpectators: rawRoom.onlineSpectators.map(named),
    };
  }, [accessError, rawRoom, t]);
  // Composer text is transient and belongs only to this viewer and room.
  const chatScope = viewerId !== undefined && room?.room.code === code && !room.isSpectator
    ? JSON.stringify([viewerId, room.room.id, code]) : null;
  const chat = chatScope && chatDraft?.scope === chatScope ? chatDraft.text : "";
  const currentChatScope = useRef(chatScope);
  useLayoutEffect(() => {
    currentChatScope.current = chatScope;
    setChatDraft(previous => previous?.scope === chatScope ? previous : null);
    setChatError(previous => previous?.scope === chatScope ? previous : null);
  }, [chatScope]);
  useLayoutEffect(() => {
    if (!rawRoom || viewerId === undefined) return;
    if (terminalStateError) {
      roomAccessReceipts.set(rawRoom, { viewerId, error: terminalStateError, dataUpdatedAt: roomDataUpdatedAt });
    } else if (priorRefusal && roomDataUpdatedAt > priorRefusal.dataUpdatedAt) {
      roomAccessReceipts.delete(rawRoom);
    }
  }, [rawRoom, viewerId, terminalStateError, roomDataUpdatedAt, priorRefusal]);
  // Chưa là thành viên thì `state` từ chối; lấy phần giới thiệu để người được mời biết mình vào đâu.
  const preview = useQuery(trpc.competition.preview.queryOptions(roomInput, {
    enabled: Boolean(code && roomQuery.isError && !room && !accessError),
    retry: false,
  }));
  const activeRoundId = room?.activeRound?.id;
  // A warning authorizes only the round and viewer that opened it.
  const confirmNextScope = viewerId !== undefined && room?.room.code === code &&
    room.room.status === "active" && room.canStartRound && activeRoundId !== undefined &&
    room.players.some(player => !player.currentResult)
    ? JSON.stringify([viewerId, room.room.id, code, activeRoundId])
    : null;
  useLayoutEffect(() => {
    setConfirmNext(previous => previous === confirmNextScope ? previous : null);
  }, [confirmNextScope]);
  // Chủ phòng bấm "Đấu lại" thì những người khác vẫn đứng ở phòng cũ: chỉ cho họ lối sang phòng mới.
  const rematchRoom =
    room?.room.status === "finished"
      ? findRematch(room.room, mine.data?.map(item => item.room) ?? [])
      : null;
  const draftKeyFor = (roundId: number | undefined) =>
    viewerId && roundId ? `cfop-room-pending:${viewerId}:${roundId}` : null;
  const viewedDraftKey = draftKeyFor(activeRoundId);
  const [storedDraft, setDraft] = useSolveDraft(viewedDraftKey);
  // A reconnect can reveal a slot already recorded by the server even when
  // the original response never arrived. That slot cannot be submitted again.
  // Only reconcile the exact current player/round after a successful state read.
  const confirmedCurrentResult = Boolean(
    roomQuery.isSuccess && !roomQuery.isFetching && !roomQuery.isPaused && roomDataUpdatedAt > 0 &&
    room?.room.code === code && room.room.status === "active" && activeRoundId &&
    viewerId !== undefined && room.isSpectator === false &&
    room.members.some(member => member.accountId === viewerId && member.role === "player") &&
    room.players.some(player => player.accountId === viewerId && player.currentResult)
  );
  const draft = confirmedCurrentResult ? null : storedDraft;
  useLayoutEffect(() => {
    if (confirmedCurrentResult && viewedDraftKey && storedDraft) setDraft(null, viewedDraftKey);
  }, [confirmedCurrentResult, viewedDraftKey, storedDraft, setDraft]);
  useEffect(() => setWaitingRematch(!live && room?.room.status === "finished"), [live, room?.room.status]);
  const refresh = async () => {
    if (code) await queryClient.invalidateQueries(trpc.competition.state.queryFilter(roomInput));
    await queryClient.invalidateQueries(trpc.competition.listMine.queryFilter());
  };
  const create = useMutation(trpc.competition.create.mutationOptions({
    onSuccess: room => setLocation(`/rooms/${room.code}`),
  }));
  const join = useMutation(trpc.competition.join.mutationOptions({
    onSuccess: async room => {
      setLocation(`/rooms/${room.code}`);
      // Đang đứng sẵn ở link phòng thì địa chỉ không đổi: phải tự hỏi lại trạng thái.
      await refresh();
    },
  }));
  const spectate = useMutation(trpc.competition.spectate.mutationOptions({
    onSuccess: async room => {
      setLocation(`/rooms/${room.code}`);
      // Đang đứng sẵn ở link phòng thì địa chỉ không đổi: phải tự hỏi lại trạng thái.
      await refresh();
    },
  }));
  const guestJoin = useMutation(trpc.competition.guestJoin.mutationOptions({
    onSuccess: async joined => {
      if (joined.guestToken) writeGuestToken(joined.guestToken);
      await refresh();
    },
  }));
  const removePlayer = useMutation(trpc.competition.removePlayer.mutationOptions({
    onSuccess: async () => {
      setKickTarget(null);
      await refresh();
    },
    onError: next => {
      setKickTarget(null);
      setError(competitionErrorText(next, t));
    },
  }));
  const allowGuests = useMutation(trpc.competition.setAllowGuests.mutationOptions({
    onSuccess: async (_result, variables) => {
      setMessage(t(variables.allowGuests ? "rooms.guest.allowed" : "rooms.guest.disallowed"));
      await refresh();
    },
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
  // MutationObserver may receive new callback options during an in-flight
  // submit (including an account/room change). Keep the original local draft
  // identity attached to the request object, never in the API payload.
  const submitOrigins = useRef(new WeakMap<object, { viewerId: number; code: string; draftKey: string; wasLate: boolean }>());
  // A round change or rapid click can try to send the same retained draft
  // before its existing mutation settles. Different rounds remain independent.
  const inFlightDraftKeys = useRef(new Set<string>());
  const submit = useMutation(trpc.competition.submit.mutationOptions({
    onSuccess: async (_result, variables) => {
      const origin = submitOrigins.current.get(variables);
      if (!origin) return;
      inFlightDraftKeys.current.delete(origin.draftKey);
      setDraft(null, origin.draftKey);
      if (origin.viewerId !== viewerId || origin.code !== code || !room) return;
      // Lượt đang mở đã có thẻ "Đã nộp"; chỉ báo riêng khi nộp bù lượt trước.
      setMessage(variables.roundId === activeRoundId ? "" : t("rooms.resultSubmitted"));
      await refresh();
    },
    onError: (next, variables) => {
      const origin = submitOrigins.current.get(variables);
      if (!origin) return;
      inFlightDraftKeys.current.delete(origin.draftKey);
      const sameRoom = origin.viewerId === viewerId && origin.code === code && Boolean(room);
      const late = origin.wasLate || (sameRoom && variables.roundId !== activeRoundId);
      // Chỉ bỏ bản nháp cũ mà máy chủ đã từ chối hẳn, không bỏ khi rớt mạng.
      if (late && isRefusal(next)) setDraft(null, origin.draftKey);
      if (!sameRoom || variables.roundId === activeRoundId) return;
      setError(competitionErrorText(next, t));
    },
  }));
  const submitDraftForRoom = (variables: Parameters<typeof submit.mutate>[0]) => {
    const key = draftKeyFor(variables.roundId);
    if (viewerId === undefined || !key || room?.isSpectator !== false || inFlightDraftKeys.current.has(key)) return;
    inFlightDraftKeys.current.add(key);
    submitOrigins.current.set(variables, { viewerId, code: variables.code, draftKey: key, wasLate: variables.roundId !== activeRoundId });
    submit.mutate(variables);
  };
  // A single MutationObserver only exposes the most recent mutate() call.
  // Match the exact current draft in the cache even when another round has
  // its own independently pending or completed request.
  const currentDraftKey = draftKeyFor(activeRoundId);
  const currentSubmissions = useMutationState({
    filters: {
      mutationKey: trpc.competition.submit.mutationKey(),
      exact: true,
      predicate: mutation => {
        const variables = mutation.state.variables;
        if (!currentDraftKey || room?.isSpectator !== false || !variables || typeof variables !== "object") return false;
        const origin = submitOrigins.current.get(variables);
        return origin?.draftKey === currentDraftKey && origin.code === code;
      },
    },
    select: mutation => ({ id: mutation.mutationId, status: mutation.state.status, isPaused: mutation.state.isPaused, error: mutation.state.error }),
  });
  const currentSubmit = currentSubmissions.reduce<(typeof currentSubmissions)[number] | undefined>(
    (latest, candidate) => !latest || candidate.id > latest.id ? candidate : latest, undefined
  );
  // Match the original draft object, not only its text: an edit made during
  // an in-flight send must survive, even if it returns to identical text.
  const chatSendOrigins = useRef(new WeakMap<object, NonNullable<typeof chatDraft>>());
  const send = useMutation(trpc.competition.sendMessage.mutationOptions({
    onSuccess: async (_result, variables) => {
      const origin = chatSendOrigins.current.get(variables);
      if (!origin) return;
      chatSendOrigins.current.delete(variables);
      setChatDraft(previous => previous === origin ? null : previous);
      if (currentChatScope.current === origin.scope) await refresh();
    },
    onError: (next, variables) => {
      const origin = chatSendOrigins.current.get(variables);
      chatSendOrigins.current.delete(variables);
      if (origin && currentChatScope.current === origin.scope) setChatError({ scope: origin.scope, text: competitionErrorText(next, t) });
    },
  }));
  const sendChat = () => {
    if (!chatScope || chatDraft?.scope !== chatScope || !chat.trim() || send.isPending) return;
    const variables = { code, content: chat };
    setChatError(null);
    chatSendOrigins.current.set(variables, chatDraft);
    send.mutate(variables);
  };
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
  // Scramble mới mở khi lượt vừa giải chưa được bấm nộp: tự nộp để không mất lượt.
  // Máy nhớ lượt đang mở và các lượt chưa gửi được, để tải lại trang vẫn tìm lại được.
  const accountIdForDraft = viewerId;
  const isMultiBlindRoom = room?.room.eventId === "333mbf";
  useEffect(() => {
    if (!activeRoundId || !accountIdForDraft || room?.isSpectator !== false) return;
    const roundKey = `cfop-room-round:${accountIdForDraft}:${code}`;
    let known: number[] = [];
    try {
      known = (localStorage.getItem(roundKey) ?? "").split(",").map(Number).filter(Boolean);
    } catch {
      return;
    }
    // MBLD còn phải nhập số khối giải đúng nên không tự nộp được.
    const unsent = (isMultiBlindRoom ? [] : known).flatMap(roundId => {
      const late = roundId === activeRoundId ? null : loadSolveDraft(draftKeyFor(roundId)!);
      return late ? [{ roundId, late }] : [];
    });
    try {
      localStorage.setItem(roundKey, [...unsent.map(item => item.roundId), activeRoundId].join(","));
    } catch {
      return;
    }
    unsent.forEach(({ roundId, late }) =>
      submitDraftForRoom({
        code,
        roundId,
        elapsedMs: late.elapsedMs,
        inspectionMs: late.inspectionMs,
        penalty: late.penalty,
      })
    );
  }, [code, activeRoundId, accountIdForDraft, room?.isSpectator, isMultiBlindRoom]);
  // Câu báo của lần bấm trước không đứng mãi sang lượt sau hay phòng đấu lại.
  useEffect(() => {
    setError("");
    setMessage("");
    join.reset();
    guestJoin.reset();
    spectate.reset();
    create.reset();
  }, [code, activeRoundId]);
  useTabFlag(room ? (activeRoundId ?? null) : undefined, t("rooms.round.newRound"));
  useEffect(() => {
    setMultiBlindSolved(0);
  }, [room?.activeRound?.id]);

  // Lỗi máy chủ khác với chưa đăng nhập. Giữ khung này cả lúc đang thử lại: đổi qua khung chờ
  // rồi dựng lại phần con (cũng đọc tài khoản) sẽ tải lại liên tục không dừng.
  if (account.data === undefined && account.errorUpdateCount > 0)
    return (
      <div className={pageContainerClass("default")}>
        <StatusFeedback tone="danger" className="mx-auto max-w-xl" onRetry={() => void account.refetch()}>
          {t("rooms.accountFailed")}
        </StatusFeedback>
      </div>
    );
  if (account.isLoading)
    return (
      <div className={pageContainerClass("default")}>
        <SkeletonCard lines={5} label={t("rooms.loadingAccount")} />
      </div>
    );
  if (!account.data && !code)
    return (
      <div className={pageContainerClass("default")}>
        <PageHeader quiet title={t("rooms.title")} description={t("rooms.lead")} />
        <GuestLobby onOpenRoom={next => setLocation(`/rooms/${next}`)} />
        <LeaderboardTeaser className="mt-6 max-sm:hidden" />
      </div>
    );
  if (!code)
    return (
      <div className={pageContainerClass("wide", "max-md:pb-2")}>
        <PageHeader quiet title={t("rooms.title")} description={t("rooms.lead")} />
        <div>
        <RoomLobby
          name={name}
          onNameChange={setName}
          defaultName={defaultRoomName}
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
          myRoomsFailed={mine.isError && !mine.data}
          onRetryMyRooms={() => void mine.refetch()}
          onCreate={() => {
            saveRoomPrefs({ eventId, format, maxPlayers });
            create.mutate({
              name: name.trim() || defaultRoomName,
              eventId,
              format,
              maxPlayers,
              multiBlindCubes,
            });
          }}
          onJoin={() => join.mutate({ code: joinCode })}
          joinError={join.error ? competitionErrorText(join.error, t) : ""}
          joinPaused={join.isPending && join.isPaused}
          joinRoomHref={join.error && isRefusal(join.error) && join.variables?.code ? `/rooms/${join.variables.code}` : undefined}
          createError={create.error ? competitionErrorText(create.error, t) : ""}
        />
        </div>
      </div>
    );

  if (accessError)
    return (
      <div className={pageContainerClass("default")}>
        <StatusFeedback tone="danger" className="mx-auto max-w-xl"
          action={<Link href="/rooms" className={buttonClass("secondary", "sm")}>{t("rooms.invite.otherCode")}</Link>}>
          {competitionErrorText(accessError, t)}
        </StatusFeedback>
      </div>
    );
  if (roomQuery.isLoading || (!room && preview.isLoading))
    return (
      <div className={pageContainerClass("default")}>
        <SkeletonCard lines={7} label={t("rooms.loadingRoom")} />
      </div>
    );
  if (!room && !account.data)
    return (
      <div className={pageContainerClass("default")}>
        <GuestJoinCard
          code={code}
          preview={preview.data}
          missing={preview.error?.data?.code === "NOT_FOUND"}
          error={guestJoin.error ? competitionErrorText(guestJoin.error, t) : ""}
          pending={guestJoin.isPending}
          onJoin={nickname => guestJoin.mutate({ code, nickname })}
        />
      </div>
    );
  if (!room)
    return (
      <div className={pageContainerClass("default")}>
        <RoomInviteCard
          code={code}
          preview={preview.data}
          missing={preview.error?.data?.code === "NOT_FOUND"}
          error={join.error || spectate.error ? competitionErrorText(join.error ?? spectate.error, t) : ""}
          joinPending={join.isPending}
          spectatePending={spectate.isPending}
          onJoin={() => join.mutate({ code })}
          onSpectate={() => spectate.mutate({ code })}
        />
      </div>
    );
  const event = isTimerEventId(room.room.eventId)
    ? room.room.eventId
    : DEFAULT_TIMER_EVENT;
  const isMultiBlind = event === "333mbf";
  const active = room.activeRound;
  const accountId = viewerId;
  const myPlayer = room.players.find(player => player.accountId === accountId);
  const submitted = Boolean(myPlayer?.currentResult);
  const canManageSpectators = room.isHost || room.isModerator;
  const onComplete = (completion: TimerCompletion) => {
    if (isMultiBlind) setMultiBlindSolved(0);
    setDraft({
      elapsedMs: completion.elapsedMs,
      inspectionMs: completion.inspectionMs,
      automaticPenalty: completion.automaticPenalty,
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
  const roomTitle = `${room.room.name} · ${competitionEventLabel(event, language)}`;
  const roomError = error || (chatError?.scope === chatScope ? chatError.text : "");
  // Người còn chưa nộp lượt đang mở: mở lượt mới lúc này là bỏ họ lại, nên hỏi trước.
  const unsubmitted = active ? room.players.filter(player => !player.currentResult) : [];
  const startRoundRequest = { code, expectedRound: { roomId: room.room.id, sequence: active?.sequence ?? room.room.currentRound } };
  const startRound = () => {
    if (unsubmitted.length) setConfirmNext(confirmNextScope);
    else start.mutate(startRoundRequest);
  };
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
      viewerId={accountId!}
      canReport={Boolean(account.data)}
      onRemovePlayer={room.isHost && room.room.format === "free" ? setKickTarget : undefined}
      chat={chat}
      onChatChange={text => { if (chatScope) setChatDraft({ scope: chatScope, text }); }}
      onSend={sendChat}
      sendPending={send.isPending}
      moderationPending={grantModerator.isPending || revokeModerator.isPending}
      onGrantModerator={accountId => grantModerator.mutate({ code, accountId })}
      onRevokeModerator={accountId => revokeModerator.mutate({ code, accountId })}
      onRemoveSpectator={setRemovalTarget}
      submittedCount={submittedCount}
      playerCount={playerCount}
      roundLimit={room.roundLimit}
      title={roomTitle}
      hideStandings={room.room.status === "finished"}
    />
  );

  const roomsLayout: PageLayoutOptions = {
    title: t("rooms.layout.title"),
    preset: layoutPrefs.layout.preset,
    presets: ROOMS_PRESETS,
    blocks: [],
    extraToggles: layoutPrefs.orderedDefs.map(def => ({ id: def.id, label: t(`rooms.layout.${def.id}`), visible: layoutPrefs.isVisible(def.id) })),
    onPreset: layoutPrefs.setPreset,
    onToggle: layoutPrefs.setVisible,
    onReorder: layoutPrefs.setOrder,
    onReset: layoutPrefs.reset,
    custom: layoutPrefs.custom,
    device: layoutPrefs.device,
  };
  return (
    <>
      <div className={pageContainerClass("default")}>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4 short:mb-1">
          <div>
            <p className="text-muted text-sm mb-2 short:mb-0">
              {competitionEventLabel(event, language)} ·{" "}
              {formatLabels[room.room.format]} ·{" "}
              {room.room.status === "finished"
                ? t("rooms.lobby.status.finished")
                : room.room.status === "waiting"
                  ? t("rooms.lobby.status.waiting")
                : room.roundLimit === null
                ? t("rooms.roundFree", { current: room.room.currentRound })
                : t("rooms.round", {
                    current: room.room.currentRound,
                    limit: room.roundLimit,
                  })}
            </p>
            <h1 className="mb-2 text-2xl font-semibold tracking-tight sm:text-3xl short:mb-0 short:!text-lg">
              {room.room.name}
            </h1>
            {room.onlineSpectatorCount ? (
              <Badge tone="strong" className="gap-1">
                {t("rooms.spectatorCount", { count: room.onlineSpectatorCount })}
              </Badge>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div ref={setSheetSlot} className="contents" />
            {active && room.canStartRound && !draft && !(submitted && submittedCount >= playerCount) && (room.roundLimit === null || submitted || !myPlayer) && (room.roundLimit === null || active.sequence < room.roundLimit) ? (
              <PendingButton
                type="button"
                variant="soft" size="sm"
                pending={start.isPending}
                onClick={startRound}
              >
                {room.roundLimit === null ? t("rooms.round.newScramble") : t("rooms.round.next")}
              </PendingButton>
            ) : null}
            {rematchRoom ? (
              <Link href={`/rooms/${rematchRoom.code}`} className={buttonClass("primary", "sm")}>
                {t("rooms.joinRematch")}
              </Link>
            ) : room.isHost && room.room.status === "finished" && room.room.format !== "free" ? (
              <PendingButton
                type="button"
                variant="soft" size="sm"
                pending={rematch.isPending}
                onClick={() => rematch.mutate({ code })}
              >
                {t("rooms.rematch")}
              </PendingButton>
            ) : null}
            <PageOptions title={t("rooms.options.title")} layout={roomsLayout}>
              {close => (
                <OptionsGroup title={t("rooms.options.room")}>
                  <OptionsRow
                    icon={<ClipboardCheck aria-hidden="true" />}
                    label={t("rooms.copyInvite")}
                    disabled={copyInvite.pending}
                    onClick={() => {
                      close();
                      void copyInvite.run();
                    }}
                  />
                  {active && !isMultiBlind && !room.isSpectator ? (
                    <OptionsRow
                      icon={<Bluetooth aria-hidden="true" />}
                      label={t("rooms.round.devices")}
                      onClick={() => {
                        close();
                        setDevicesOpen(value => !value);
                      }}
                    />
                  ) : null}
                  {room.isHost && room.room.format === "free" && room.room.status !== "finished" ? (
                    <OptionsRow
                      icon={<Users aria-hidden="true" />}
                      label={t(room.room.allowGuests ? "rooms.guest.disallow" : "rooms.guest.allow")}
                      disabled={allowGuests.isPending}
                      onClick={() => {
                        close();
                        allowGuests.mutate({ code, allowGuests: !room.room.allowGuests });
                      }}
                    />
                  ) : null}
                  {account.data && room.room.status !== "finished" ? (
                    <OptionsRow
                      icon={<UserPlus aria-hidden="true" />}
                      label={t("friends.invite.option")}
                      onClick={() => {
                        close();
                        setInviting(true);
                      }}
                    />
                  ) : null}
                  {!room.isHost || room.room.format === "free" ? (
                    <OptionsRow
                      icon={<BoxArrowRight aria-hidden="true" />}
                      label={t("rooms.leave")}
                      tone="danger"
                      disabled={leave.isPending}
                      onClick={() => {
                        close();
                        // Phòng tính lượt đã bắt đầu thì rời là không vào thi lại được.
                        if (room.room.format !== "free" && room.room.status === "active" && !room.isSpectator) setConfirmLeave(true);
                        else leave.mutate({ code });
                      }}
                    />
                  ) : null}
                  {room.isHost && room.room.status !== "active" ? (
                    <OptionsRow
                      icon={<Trash2 aria-hidden="true" />}
                      label={t("rooms.delete")}
                      tone="danger"
                      onClick={() => {
                        close();
                        deleteCurrentRoom();
                      }}
                    />
                  ) : null}
                </OptionsGroup>
              )}
            </PageOptions>
          </div>
        </div>
        {room.isSpectator ? (
          <StatusFeedback tone="info">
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
          </StatusFeedback>
        ) : null}
        {(roomQuery.isError && !accessError) || roomQuery.isPaused ? (
          <StatusFeedback tone="info" className="mb-4" onRetry={() => void roomQuery.refetch()}>
            {t("rooms.stale")}
          </StatusFeedback>
        ) : null}
        <div className="grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] items-start gap-4">
          <section className={cn("flex flex-col gap-4", showSidebar ? "col-span-12 lg:col-span-8" : "col-span-12")}>
            {room.room.status === "finished" && room.standings.length ? null : (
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
                pendingMultiBlind={isMultiBlind ? draft : null}
                multiBlindSolved={multiBlindSolved}
                onMultiBlindSolvedChange={setMultiBlindSolved}
                onComplete={onComplete}
                draft={draft}
                devicesOpen={devicesOpen}
                roundResults={sortRoundResults(room.players).map(player => ({
                  accountId: player.accountId,
                  name: player.displayName,
                  label: competitionResultLabel(player.currentResult, event, t),
                  mine: player.accountId === accountId,
                }))}
                onInvite={() => void sendInvite.run()}
                code={room.room.code}
                playerNames={room.members.filter(member => member.role === "player").map(member => member.displayName)}
                inviteSent={inviteSentFor === code}
                onDraftPenalty={penalty => draft && setDraft({ ...draft, penalty })}
                onSubmitDraft={() =>
                  draft && submitDraftForRoom({
                    code,
                    roundId: active!.id,
                    elapsedMs: draft.elapsedMs,
                    inspectionMs: draft.inspectionMs,
                    penalty: draft.penalty,
                  })
                }
                waitingNames={room.players
                  .filter(player => !player.currentResult && player.accountId !== accountId)
                  .map(player => player.displayName)}
                onStartRound={startRound}
                onFinish={() => finish.mutate({ code })}
                onSubmitMultiBlind={() =>
                  submitDraftForRoom({
                    code,
                    roundId: active!.id,
                    elapsedMs: draft!.elapsedMs,
                    inspectionMs: draft!.inspectionMs,
                    penalty: draft!.penalty,
                    multiBlind: {
                      attempted: room.room.multiBlindCubes,
                      solved: multiBlindSolved,
                    },
                  })
                }
                startPending={start.isPending}
                finishPending={finish.isPending}
                submitPending={currentSubmit?.status === "pending"}
                submitPaused={currentSubmit?.status === "pending" && currentSubmit.isPaused}
                submitError={currentSubmit?.status === "error" && currentSubmit.error ? competitionErrorText(currentSubmit.error, t) : ""}
                submittedCount={submittedCount}
                playerCount={playerCount}
              />
            )}
            {room.room.status === "finished" && room.standings.length ? (
              <FinalStandings eventId={event} standings={room.standings} accountId={accountId} title={roomTitle} rule={t(isMultiBlind ? "rooms.sidebar.standingsRule" : formatDescriptionKey[room.room.format])} />
            ) : null}
          </section>
          {showSidebar ? <aside className="col-span-12 hidden lg:col-span-4 lg:block">{sidebar}</aside> : null}
        </div>
        {message ? (
          <StatusFeedback tone="success" className="mt-6">
            {message}
          </StatusFeedback>
        ) : null}
        {roomError ? (
          <StatusFeedback tone="danger" className="mt-6">
            {roomError}
          </StatusFeedback>
        ) : null}
        <RoomSidebarSheet submittedCount={submittedCount} playerCount={playerCount} finished={room.room.status === "finished"} inlineSlot={sheetSlot}>
          {sidebar}
        </RoomSidebarSheet>
      </div>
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
        open={Boolean(kickTarget)}
        title={t("rooms.guest.removeConfirmTitle", { name: kickTarget?.displayName ?? "" })}
        description={t("rooms.guest.removeConfirmDetail")}
        confirmLabel={t("rooms.guest.remove")}
        tone="danger"
        pending={removePlayer.isPending}
        onConfirm={() => { if (kickTarget) removePlayer.mutate({ code, accountId: kickTarget.accountId }); }}
        onClose={() => setKickTarget(null)}
      />
      <ConfirmDialog
        open={confirmLeave}
        title={t("rooms.leaveConfirmTitle")}
        description={t("rooms.leaveConfirmDetail")}
        confirmLabel={t("rooms.leave")}
        tone="danger"
        pending={leave.isPending}
        onConfirm={() => leave.mutate({ code })}
        onClose={() => setConfirmLeave(false)}
      />
      <ConfirmDialog
        open={confirmNext !== null && confirmNext === confirmNextScope && unsubmitted.length > 0}
        title={t("rooms.nextConfirmTitle")}
        description={t("rooms.nextConfirmDetail", { count: unsubmitted.length, names: unsubmitted.map(player => player.displayName).join(", ") })}
        confirmLabel={room.roundLimit === null ? t("rooms.round.newScramble") : t("rooms.round.next")}
        pending={start.isPending}
        onConfirm={() => {
          setConfirmNext(null);
          if (confirmNext !== null && confirmNext === confirmNextScope && unsubmitted.length > 0) start.mutate(startRoundRequest);
        }}
        onClose={() => setConfirmNext(null)}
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
      {inviting ? <InviteFriendsDialog open onClose={() => setInviting(false)} roomCode={code} /> : null}
    </>
  );
}
