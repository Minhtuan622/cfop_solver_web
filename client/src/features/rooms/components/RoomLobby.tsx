import { ErrorNote } from "@/components/ui/ErrorNote";
import { useState } from "react";
import { Link } from "wouter";
import { ChevronDown, ChevronRight, Swords } from "@/components/ui/Icon";
import { Field, LoadingTransition, PendingButton, SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import {
  competitionEventLabel,
  formatLabels,
  roundFormats,
  type RoomFormat,
} from "@/features/competition";
import { PillGroup } from "@/components/ui/DesignSystem";
import { TIMER_EVENTS, timerEventLabel, type TimerEventId } from "@/lib/timerEvents";
import { LeaderboardTeaser } from "@/features/competition/components/LeaderboardTeaser";
import { useLanguage } from "@/contexts/LanguageContext";
import type { RoomSummary } from "../lib/roomTypes";
import { roomCodeFrom } from "../lib/roomPrefs";
import { Input } from "@/components/ui/FormControls";
import { Select } from "@/components/ui/Select";
import { Button, buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/StudioFeedback";
import { Badge } from "@/components/ui/Badge";

type Props = {
  name: string;
  onNameChange: (value: string) => void;
  eventId: TimerEventId;
  onEventIdChange: (value: TimerEventId) => void;
  format: RoomFormat;
  onFormatChange: (value: RoomFormat) => void;
  maxPlayers: number;
  onMaxPlayersChange: (value: number) => void;
  multiBlindCubes: number;
  onMultiBlindCubesChange: (value: number) => void;
  joinCode: string;
  onJoinCodeChange: (value: string) => void;
  createPending: boolean;
  joinPending: boolean;
  myRooms: RoomSummary[];
  myRoomsPending: boolean;
  /** Không tải được danh sách: không được nói là "chưa có phòng". */
  myRoomsFailed?: boolean;
  onRetryMyRooms?: () => void;
  onCreate: () => void;
  /** Tên dùng khi người tạo để trống. */
  defaultName?: string;
  onJoin: () => void;
  /** Lỗi hiện ngay dưới form vừa bấm, không để trôi xuống cuối trang. */
  joinError?: string;
  createError?: string;
  /** Mất mạng: yêu cầu vào phòng đang được giữ lại. */
  joinPaused?: boolean;
  /** Phòng có thật nhưng không vào thi được (đầy, đã bắt đầu): lối sang trang phòng để xem. */
  joinRoomHref?: string;
};

const MY_ROOMS_SHOWN = 5;

/** Sảnh Thi đấu: phòng của bạn trước, rồi tạo phòng và nhập mã, cuối cùng là top 3 tuần này. */
export function RoomLobby({
  name,
  onNameChange,
  eventId,
  onEventIdChange,
  format,
  onFormatChange,
  maxPlayers,
  onMaxPlayersChange,
  multiBlindCubes,
  onMultiBlindCubesChange,
  joinCode,
  onJoinCodeChange,
  createPending,
  joinPending,
  myRooms,
  myRoomsPending,
  myRoomsFailed,
  onRetryMyRooms,
  onCreate,
  defaultName,
  onJoin,
  joinError,
  createError,
  joinPaused,
  joinRoomHref,
}: Props) {
  const { language, t } = useLanguage();
  // Trên điện thoại, form tạo phòng gấp lại sau một nút để màn này nằm gọn.
  const [createOpen, setCreateOpen] = useState(false);
  const [showAllRooms, setShowAllRooms] = useState(false);
  // Phòng đang thi luôn hiện; còn lại chỉ vài phòng gần nhất cho gọn.
  const visibleRooms = showAllRooms ? myRooms : myRooms.filter((room, index) => index < MY_ROOMS_SHOWN || room.status === "active");
  const hiddenRooms = myRooms.length - visibleRooms.length;
  const statusLabel = (status: RoomSummary["status"]) =>
    status ? t(`rooms.lobby.status.${status}`) : null;
  return (
    <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12 lg:grid-rows-[auto_1fr]">
        {/* Thứ tự trong DOM trùng thứ tự nhìn trên điện thoại (vào mã, phòng của bạn, tạo phòng) để Tab không nhảy. */}
        <section data-theme="light" className="flex flex-col rounded-card bg-tile-yellow p-5 text-on-tile-light sm:p-7 lg:col-span-5 lg:col-start-1 lg:row-start-1">
          <h2 className="mb-2 font-display text-2xl font-bold tracking-tight sm:text-4xl">{t("rooms.lobby.joinByCode")}</h2>
          <p className="mb-5 mt-0 text-sm max-sm:hidden">{t("rooms.lobby.joinHint")}</p>
          <form
            className="mt-auto flex w-full flex-wrap items-end gap-2 text-left"
            onSubmit={form => {
              form.preventDefault();
              onJoin();
            }}
          >
            <Field id="room-join-code" label={t("rooms.lobby.codeLabel")} required className="min-w-24 flex-1">
              <Input
                className="uppercase tracking-wide"
                id="room-join-code"
                required
                minLength={4}
                aria-invalid={joinError ? true : undefined}
                aria-describedby={joinError ? "room-join-error" : undefined}
                value={joinCode}
                onChange={input => onJoinCodeChange(roomCodeFrom(input.target.value))}
                placeholder="ABC123"
              />
            </Field>
            <PendingButton variant="primary" size="md" className="mb-px shrink-0" pending={joinPending}>
              {t("rooms.lobby.join")}
            </PendingButton>
          </form>
          {joinPaused ? <p role="status" className="mb-0 mt-3 text-sm font-semibold">{t("rooms.lobby.joinOffline")}</p> : null}
          {joinError ? (
            <ErrorNote boxed as="div" className="mt-3">
              <span id="room-join-error">{joinError}</span>
              {joinRoomHref ? (
                <Link href={joinRoomHref} className="mt-1 flex items-center font-semibold underline coarse:min-h-11">{t("rooms.lobby.openRoomPage")}</Link>
              ) : null}
            </ErrorNote>
          ) : null}
        </section>
      <section aria-labelledby="rooms-mine-heading" className="rounded-card bg-surface p-2 sm:p-4 lg:col-span-5 lg:col-start-1 lg:row-start-2 lg:self-start">
        <h2 id="rooms-mine-heading" className="mb-2 px-3 pt-2 font-display text-xl font-bold tracking-tight">
          {t("rooms.lobby.myRooms")}
        </h2>
        {myRoomsPending ? (
          <SkeletonList rows={3} label={t("rooms.lobby.loadingRooms")} />
        ) : myRoomsFailed ? (
          <StatusFeedback tone="danger" onRetry={onRetryMyRooms}>{t("rooms.lobby.loadFailed")}</StatusFeedback>
        ) : myRooms.length ? (
          <LoadingTransition>
            <ul className="m-0 list-none p-0">
              {visibleRooms.map(room => {
                const status = statusLabel(room.status);
                const formatLabel = room.format && room.format in formatLabels ? formatLabels[room.format as RoomFormat] : null;
                return (
                  <li key={room.id}>
                    <Link
                      href={`/rooms/${room.code}`}
                      className="flex items-center gap-3 rounded-panel px-3 py-3 text-sm no-underline transition-colors hover:bg-surface-2"
                    >
                      <span
                        className={cn(
                          "grid size-10 shrink-0 place-items-center rounded-full",
                          room.status === "active" ? "bg-primary-soft text-primary" : "bg-surface-2 text-muted"
                        )}
                      >
                        <Swords aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate text-ink">{room.name}</strong>
                        <small className="block truncate text-muted">
                          {[competitionEventLabel(room.eventId, language), formatLabel, room.status !== "active" ? status : null]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </span>
                      {room.status === "active" ? (
                        <Badge tone="soft">
                          {status}
                        </Badge>
                      ) : null}
                      <Badge className="hidden font-mono sm:inline">
                        {room.code}
                      </Badge>
                      <ChevronRight className="shrink-0 text-base text-muted" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
            {hiddenRooms > 0 ? (
              <Button variant="ghost" size="sm" type="button" className="mt-1" onClick={() => setShowAllRooms(true)}>
                {t("rooms.lobby.showMore", { count: hiddenRooms })}
              </Button>
            ) : null}
          </LoadingTransition>
        ) : (
          <EmptyState compact title={t("rooms.lobby.emptyTitle")} description={t("rooms.lobby.emptyDetail")} />
        )}
      </section>
        <div className="flex flex-col gap-5 max-lg:contents lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1">
        <section className="rounded-card bg-surface p-5 sm:p-7 max-sm:py-4">
          <h2 className="mb-4 font-display text-xl font-bold tracking-tight max-sm:hidden">{t("rooms.lobby.createTitle")}</h2>
          <button
            type="button"
            aria-expanded={createOpen}
            aria-controls="room-create-form"
            onClick={() => setCreateOpen(open => !open)}
            className={cn("flex w-full items-center justify-between gap-3 text-left font-display text-xl font-bold tracking-tight text-ink sm:hidden", createOpen && "mb-4")}
          >
            {t("rooms.lobby.createTitle")}
            <ChevronDown aria-hidden="true" className={cn("text-base text-muted transition-transform", createOpen && "rotate-180")} />
          </button>
          <form
            id="room-create-form"
            className={createOpen ? undefined : "max-sm:hidden"}
            onSubmit={form => {
              form.preventDefault();
              onCreate();
            }}
          >
            <div className="mb-4">
              <span className="mb-1 block text-xs font-semibold text-muted">{t("rooms.lobby.mode")}</span>
              <div className="inline-flex rounded-full bg-surface-2 p-1">
                <PillGroup<"round" | "free">
                  value={format === "free" ? "free" : "round"}
                  onChange={mode => onFormatChange(mode === "free" ? "free" : "ao5")}
                  label={t("rooms.lobby.mode")}
                  options={[
                    { value: "round", label: t("rooms.lobby.mode.round") },
                    { value: "free", label: t("rooms.lobby.mode.free") },
                  ]}
                />
              </div>
              {format === "free" ? <p className="mb-0 mt-2 text-xs text-muted">{t("rooms.lobby.mode.freeHint")}</p> : null}
            </div>
            <div className="grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] gap-x-4">
              <Field id="room-name" label={t("rooms.lobby.nameLabel")} className="col-span-12 sm:col-span-6">
                <Input
                  id="room-name"
                  minLength={2}
                  maxLength={80}
                  placeholder={defaultName}
                  value={name}
                  onChange={input => onNameChange(input.target.value)}
                />
              </Field>
              <Field id="room-event" label={t("rooms.lobby.eventLabel")} className="col-span-12 sm:col-span-6">
                <Select
                  id="room-event"
                  value={eventId}
                  onChange={input => onEventIdChange(input.target.value as TimerEventId)}
                >
                  {TIMER_EVENTS.map(item => (
                    <option key={item.id} value={item.id}>
                      {timerEventLabel(item.id, language)}
                    </option>
                  ))}
                </Select>
              </Field>
              {eventId === "333mbf" ? (
                <Field id="room-blind-cubes" label={t("rooms.lobby.mbldLabel")} className="col-span-12 sm:col-span-6">
                  <Input
                    id="room-blind-cubes"
                    type="number"
                    min={2}
                    max={99}
                    value={multiBlindCubes}
                    onChange={input =>
                      onMultiBlindCubesChange(Math.max(2, Math.min(99, Number(input.target.value) || 2)))
                    }
                  />
                </Field>
              ) : null}
            </div>
            <details className="group mt-1">
              <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-semibold text-muted transition-colors hover:text-ink">
                {format === "free" ? t("rooms.lobby.optionsFree") : t("rooms.lobby.options")}
                <ChevronDown aria-hidden="true" className="text-sm transition-transform group-open:rotate-180" />
              </summary>
              <div className="mt-3 grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] gap-x-4">
                {format !== "free" ? (
                  <Field id="room-format" label={t("rooms.lobby.formatLabel")} className="col-span-12 sm:col-span-6">
                    <Select
                      id="room-format"
                      value={format}
                      onChange={input => onFormatChange(input.target.value as RoomFormat)}
                    >
                      {roundFormats.map(value => (
                        <option key={value} value={value}>
                          {formatLabels[value]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                ) : null}
                <Field id="room-max-players" label={t("rooms.lobby.maxPlayersLabel")} className="col-span-12 sm:col-span-6">
                  <Select
                    id="room-max-players"
                    value={String(maxPlayers)}
                    onChange={input => onMaxPlayersChange(Number(input.target.value))}
                  >
                    {[2, 4, 6, 8, 12, 16].map(value => (
                      <option key={value} value={String(value)}>
                        {t("rooms.lobby.playerCount", { count: value })}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            </details>
            <PendingButton variant="soft" size="md" className="mt-4" pending={createPending}>
              {t("rooms.lobby.create")}
            </PendingButton>
            {createError ? <ErrorNote boxed as="div" className="mt-3">{createError}</ErrorNote> : null}
          </form>
        </section>
        <LeaderboardTeaser className="max-sm:hidden" />
        </div>
    </div>
  );
}
