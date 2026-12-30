import { ScrambleMoves } from "@/components/common/ScrambleMoves";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { useEffect, useRef } from "react";
import { PuzzleScramblePreview } from "@/components/common/PuzzleScramblePreview";
import {
  SolveTimer,
  type TimerCompletion,
} from "@/components/common/SolveTimer";
import { isBlindEvent } from "@/lib/timerEvents";
import { useBluetoothTimer } from "@/features/timer/useBluetoothTimer";
import { BluetoothTimerBar } from "@/features/timer/components/BluetoothTimerBar";
import { BluetoothTimerHero } from "@/features/timer/components/BluetoothTimerHero";
import { useSmartCube } from "@/features/timer/useSmartCube";
import { SmartCubeBar } from "@/features/timer/components/SmartCubeBar";
import { SmartCubeHero } from "@/features/timer/components/SmartCubeHero";
import { PendingButton } from "@/components/ui/StudioUI";
import { formatMultiBlindTime, multiBlindResult } from "@/lib/multiBlind";
import type { TimerEventId } from "@/lib/timerEvents";
import { useLanguage } from "@/contexts/LanguageContext";
import type { PendingSolve, RoomActiveRound } from "../lib/roomTypes";
import { Input } from "@/components/ui/FormControls";
import { Button } from "@/components/ui/Button";
import { Check } from "@/components/ui/Icon";
import { formatSolveTime } from "@/lib/solveHistory";
import type { SolveDraft } from "@/lib/solveDraft";
import { cn } from "@/lib/utils";
import { usePenaltyKeys } from "@/lib/usePenaltyKeys";

type Props = {
  status: "waiting" | "active" | "finished";
  isHost: boolean;
  isSpectator: boolean;
  /** `null` = không giới hạn lượt (Multiplayer). */
  roundLimit: number | null;
  /** Phòng Multiplayer: chơi tự do, không có nút hoàn tất thể thức. */
  freePlay: boolean;
  /** Server cho phép người đang xem mở scramble mới (chủ phòng, hoặc Multiplayer khi mọi người đã nộp). */
  canStart: boolean;
  currentRound: number;
  eventId: TimerEventId;
  multiBlindCubes: number;
  activeRound: RoomActiveRound | null;
  submitted: boolean;
  myResultLabel: string;
  pendingMultiBlind: PendingSolve | null;
  multiBlindSolved: number;
  onMultiBlindSolvedChange: (value: number) => void;
  onComplete: (completion: TimerCompletion) => void;
  /** Lượt vừa giải, chờ chọn OK/+2/DNF rồi mới nộp. */
  draft: SolveDraft | null;
  onDraftPenalty: (penalty: SolveDraft["penalty"]) => void;
  onSubmitDraft: () => void;
  /** Tên những người thi chưa nộp lượt này. */
  waitingNames: string[];
  /** Gửi link mời khi phòng còn đang chờ; `inviteSent` là đã chép hoặc chia sẻ xong. */
  /** Kết quả lượt này của những người đã nộp, nhanh trước; chỉ hiện sau khi mình nộp. */
  roundResults?: { accountId: number; name: string; label: string; mine: boolean }[];
  onInvite?: () => void;
  /** Mã phòng và những người đã vào, hiện to khi phòng đang chờ. */
  code?: string;
  playerNames?: string[];
  /** Hàng kết nối đồng hồ, cube thông minh; mở từ Tùy chọn của phòng. */
  devicesOpen?: boolean;
  inviteSent?: boolean;
  onStartRound: () => void;
  onFinish: () => void;
  onSubmitMultiBlind: () => void;
  startPending: boolean;
  finishPending: boolean;
  submitPending: boolean;
  /** Đang mất mạng: lần nộp được giữ lại và tự gửi khi có mạng. */
  submitPaused?: boolean;
  /** Vì sao lần nộp vừa rồi bị từ chối. */
  submitError?: string;
  /** Số người đã nộp ở lượt này và tổng số người thi (để báo "3/5 đã nộp"). */
  submittedCount: number;
  playerCount: number;
};

export function RoomRoundPanel({
  status,
  isHost,
  isSpectator,
  roundLimit,
  freePlay,
  canStart,
  currentRound,
  eventId,
  multiBlindCubes,
  activeRound,
  submitted,
  myResultLabel,
  pendingMultiBlind,
  multiBlindSolved,
  onMultiBlindSolvedChange,
  onComplete,
  draft,
  onDraftPenalty,
  onSubmitDraft,
  waitingNames,
  onInvite,
  code,
  playerNames = [],
  devicesOpen = false,
  inviteSent,
  roundResults = [],
  onStartRound,
  onFinish,
  onSubmitMultiBlind,
  startPending,
  finishPending,
  submitPending,
  submitPaused = false,
  submitError = "",
  submittedCount,
  playerCount,
}: Props) {
  const { language, t } = useLanguage();
  const isMultiBlind = eventId === "333mbf";
  usePenaltyKeys(!isMultiBlind && Boolean(draft) && !submitted, onDraftPenalty);
  const bluetooth = useBluetoothTimer();
  const bleTimer =
    !isMultiBlind && bluetooth.status === "connected" ? bluetooth.timer : null;
  const bleBar = !isMultiBlind ? (
    <BluetoothTimerBar
      status={bluetooth.status}
      deviceName={bluetooth.deviceName}
      errorKey={bluetooth.errorKey}
      lostConnection={bluetooth.lostConnection}
      onConnect={() => void bluetooth.connect()}
      onDisconnect={bluetooth.disconnect}
    />
  ) : null;
  const eventScramble = activeRound?.scramble ?? "";
  const bleSolveRef = useRef<{ at: number; ms: number } | null>(null);
  useEffect(() => {
    const timer = bluetooth.timer;
    if (!timer) return;
    const onStop = (event: Event) => {
      const ms = (event as CustomEvent<{ currentTime?: number }>).detail?.currentTime;
      if (typeof ms === "number" && Number.isFinite(ms) && ms > 0) {
        bleSolveRef.current = { at: Date.now(), ms };
      }
    };
    timer.addEventListener("stop", onStop);
    return () => timer.removeEventListener("stop", onStop);
  }, [bluetooth.timer]);
  const smartCube = useSmartCube({
    enabled:
      !isMultiBlind &&
      eventId === "333" &&
      eventScramble.length > 0 &&
      !submitted &&
      !draft,
    targetScramble: eventScramble,
    onSolveComplete: ({ elapsedMs }) => {
      const stop = bleSolveRef.current;
      const finalMs =
        stop && Date.now() - stop.at < 5_000 ? stop.ms : elapsedMs;
      onComplete({
        elapsedMs: finalMs,
        inspectionMs: 0,
        automaticPenalty: "none",
        phaseSplits: [],
      });
    },
  });
  const smartCubeActive =
    !isMultiBlind &&
    eventId === "333" &&
    smartCube.status === "connected";
  const smartCubeBar = !isMultiBlind ? (
    <SmartCubeBar
      status={smartCube.status}
      cubeName={smartCube.cubeName}
      batteryPercent={smartCube.batteryPercent}
      errorKey={smartCube.errorKey}
      lowBattery={smartCube.lowBattery}
      onConnect={kind => void smartCube.connect(kind)}
      onDisconnect={smartCube.disconnect}
      onResync={smartCube.resync}
    />
  ) : null;
  const smartCubeHero = smartCubeActive ? (
    <SmartCubeHero
      smartCube={smartCube}
      onDisconnect={smartCube.disconnect}
      externalTimer={
        bleTimer
          ? {
              deviceName: bluetooth.deviceName ?? "GAN Timer",
              timer: bleTimer,
            }
          : undefined
      }
    />
  ) : null;
  const bleHero = bleTimer ? (
    <BluetoothTimerHero
      timer={bleTimer}
      deviceName={bluetooth.deviceName ?? "GAN Timer"}
      onDisconnect={bluetooth.disconnect}
      onSolveComplete={elapsedMs =>
        onComplete({
          elapsedMs,
          inspectionMs: 0,
          automaticPenalty: "none",
          phaseSplits: [],
        })
      }
    />
  ) : null;
  const mbState = pendingMultiBlind
    ? multiBlindResult(
        { attempted: multiBlindCubes, solved: multiBlindSolved },
        pendingMultiBlind.elapsedMs
      )
    : null;
  const allSubmitted = playerCount > 0 && submittedCount >= playerCount;
  const hasNextRound = !freePlay && allSubmitted && (roundLimit === null || currentRound < roundLimit);
  const submittedBox = (
    <div className="rounded-card bg-success-soft px-6 py-8 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-surface text-success">
        <Check className="text-2xl" aria-hidden="true" />
      </span>
      <p className="mb-0 mt-3 text-xl font-semibold tabular-nums text-ink">
        {t("rooms.round.submitted", { result: myResultLabel })}
      </p>
      <p role="status" className="mb-0 mt-1 text-sm text-muted">
        {allSubmitted
          ? t(canStart ? "rooms.round.allSubmitted" : "rooms.round.waitingHostNext")
          : t("rooms.round.submittedWait", { done: submittedCount, total: playerCount })}
      </p>
      {roundResults.length > 1 ? (
        <ol aria-label={t("rooms.round.results")} className="mx-auto mb-0 mt-3 flex max-w-xs list-none flex-col gap-1 p-0 text-sm">
          {roundResults.map(row => (
            <li key={row.accountId} className={cn("flex items-center gap-3 rounded-panel px-3 py-1.5", row.mine ? "bg-primary-soft" : "bg-surface")}>
              <span className="min-w-0 flex-1 truncate text-left font-medium text-ink">{row.name}</span>
              <b className="shrink-0 tabular-nums text-ink">{row.label}</b>
            </li>
          ))}
        </ol>
      ) : null}
      {waitingNames.length ? (
        <p className="mb-0 mt-1 break-words text-sm text-ink">{t("rooms.round.waitingNames", { names: waitingNames.join(", ") })}</p>
      ) : null}
      {canStart && (freePlay || hasNextRound) ? (
        <PendingButton
          type="button"
          variant="primary" size="md" className="mt-4"
          pending={startPending}
          onClick={onStartRound}
        >
          {t(freePlay ? "rooms.round.newScramble" : "rooms.round.next")}
        </PendingButton>
      ) : null}
    </div>
  );
  const submitNote = submitPaused ? (
    <p role="status" className="mb-0 mt-3 text-sm text-ink">{t("rooms.round.offline")}</p>
  ) : submitError ? (
    <ErrorNote boxed className="mb-0 mt-3">{submitError}</ErrorNote>
  ) : null;
  const draftBox = draft ? (
    <div className="rounded-card bg-surface px-6 py-8 text-center">
      <h2 className="m-0 text-sm font-semibold text-muted">{t("rooms.round.pendingTitle")}</h2>
      <p className="mb-0 mt-2 text-4xl font-semibold tabular-nums text-ink">
        {draft.penalty === "DNF" ? "DNF" : draft.penalty === "+2" ? `${formatSolveTime(draft.elapsedMs + 2_000)}+` : formatSolveTime(draft.elapsedMs)}
      </p>
      <div className="mt-4 flex justify-center gap-2">
        {(["none", "+2", "DNF"] as const).map(option => (
          <Button key={option} variant={draft.penalty === option ? "selected" : "secondary"} size="md" type="button" aria-pressed={draft.penalty === option} onClick={() => onDraftPenalty(option)}>
            {option === "none" ? "OK" : option}
          </Button>
        ))}
      </div>
      <p className="m-0 mt-2 text-xs text-muted max-lg:hidden coarse:hidden">{t("daily.penaltyKeys")}</p>
      <PendingButton type="button" variant="primary" size="md" className="mt-4" pending={submitPending} onClick={onSubmitDraft}>
        {t("daily.submit")}
      </PendingButton>
      {submitNote}
    </div>
  ) : null;
  const preview =
    activeRound && !isMultiBlind ? (
      <div className="mx-auto h-40 w-full max-w-xs sm:h-64">
        <PuzzleScramblePreview toggleSideOnPhone eventId={eventId} scramble={activeRound.scramble} language={language} />
      </div>
    ) : null;

  if (status === "finished")
    return (
      <div className="rounded-panel bg-success-soft px-4 py-3 text-sm text-ink">
        {freePlay
          ? t("rooms.round.finishedFree")
          : `${t("rooms.round.finished")} ${isHost ? t("rooms.round.finishedHost") : ""}`}
      </div>
    );

  if (!activeRound)
    return (
      <div className="flex flex-col items-center justify-center rounded-card bg-surface px-6 py-10 text-center lg:min-h-[28rem] short:py-4">
        <h2 className="m-0 text-base font-semibold tracking-tight text-muted">{t("rooms.round.waitingTitle")}</h2>
        {code && !currentRound ? (
          <>
            <p className="mb-0 mt-5 text-xs font-semibold text-muted short:mt-2">{t("rooms.lobby.codeLabel")}</p>
            <p className="m-0 select-all font-mono text-[min(3.75rem,13vw)] font-bold tracking-[0.2em] text-ink sm:text-7xl short:!text-4xl">{code}</p>
          </>
        ) : null}
        {playerNames.length ? (
          <ul aria-label={t("rooms.member.role.player")} className="mb-0 mt-6 flex max-w-lg list-none flex-wrap justify-center gap-2 p-0 short:mt-2">
            {playerNames.map((name, index) => (
              <li key={`${index}-${name}`} className="rounded-full bg-surface-2 px-4 py-2 text-base font-semibold text-ink">{name}</li>
            ))}
          </ul>
        ) : null}
        {isHost || (freePlay && canStart) ? (
          <div className="mt-8 flex flex-wrap justify-center gap-2 short:mt-3">
            <PendingButton
              type="button"
              variant="primary" size="lg"
              pending={startPending}
              onClick={onStartRound}
            >
              {freePlay ? t("rooms.round.startFree") : t("rooms.round.start")}
            </PendingButton>
            {currentRound && !freePlay ? (
              <PendingButton
                type="button"
                variant="success" size="lg"
                pending={finishPending}
                onClick={onFinish}
              >
                {t("rooms.round.finish")}
              </PendingButton>
            ) : null}
          </div>
        ) : (
          <p className="mb-0 mt-6 text-sm text-muted">{freePlay ? t("rooms.round.waitingFree") : t("rooms.round.waitingHostShort")}</p>
        )}
        {onInvite && !currentRound ? (
          <Button variant="soft" size="md" type="button" className="mt-3" onClick={onInvite}>
            {t(inviteSent ? "rooms.round.inviteSent" : "rooms.round.invite")}
          </Button>
        ) : null}
      </div>
    );

  return (
    <div className="flex flex-col gap-4">
      <div className="text-center">
        {isMultiBlind ? (
          <div className="mt-2 text-left">
            <p>
              {t("rooms.round.bundle", {
                count: activeRound.scrambleBundle.length,
                limit: formatMultiBlindTime(
                  multiBlindResult({ attempted: multiBlindCubes, solved: 0 }, 0).timeLimitMs
                ),
              })}
            </p>
            <ol className="list-decimal overflow-hidden rounded-panel bg-surface pl-6">
              {activeRound.scrambleBundle.map((scramble, index) => (
                <li key={`${index}-${scramble}`} className="block break-words px-4 py-3 font-mono text-sm">
                  <ScrambleMoves scramble={scramble} />
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <p className="mb-0 mt-1 break-words text-xl font-semibold leading-snug tracking-wide sm:text-3xl short:!text-lg">
            {activeRound.scramble}
          </p>
        )}
      </div>
      {isSpectator ? (
        <div className="rounded-panel bg-surface-2 px-4 py-3 text-sm text-ink">{t("rooms.round.spectating")}</div>
      ) : isMultiBlind ? (
        submitted ? (
          submittedBox
        ) : pendingMultiBlind ? (
          <div className="rounded-card bg-surface p-5 sm:p-6">
            <h2 className="text-sm font-semibold tracking-tight">{t("rooms.round.mbldTitle")}</h2>
            <label className="mb-1.5 block text-sm font-medium text-ink">
              {t("rooms.round.mbldSolved")}
              <Input
                className="mt-1"
                type="number"
                min={0}
                max={multiBlindCubes}
                value={multiBlindSolved}
                onChange={input =>
                  onMultiBlindSolvedChange(Math.max(0, Math.min(multiBlindCubes, Number(input.target.value) || 0)))
                }
              />
            </label>
            <p>
              {t("rooms.round.mbldScore", {
                score: mbState?.score ?? 0,
                unsolved: mbState?.unsolved ?? multiBlindCubes,
              })}
              {mbState && !mbState.valid ? t("timer.multiBlindDnf") : ""}
            </p>
            <PendingButton
              type="button"
              variant="primary" size="md"
              pending={submitPending}
              onClick={onSubmitMultiBlind}
            >
              {t("rooms.round.mbldSubmit")}
            </PendingButton>
            {submitNote}
          </div>
        ) : (
          <SolveTimer key={activeRound.id} onComplete={onComplete} soundEnabled inspectionEnabled={!isBlindEvent(eventId)} />
        )
      ) : submitted ? (
        submittedBox
      ) : draft ? (
        draftBox
      ) : (
        <>
          {devicesOpen ? (
            <div id="room-devices">
              {smartCubeBar}
              {bleBar}
            </div>
          ) : null}
          {smartCubeHero ??
            bleHero ?? <SolveTimer key={activeRound.id} onComplete={onComplete} soundEnabled inspectionEnabled={!isBlindEvent(eventId)} />}
        </>
      )}
      {preview}
    </div>
  );
}
